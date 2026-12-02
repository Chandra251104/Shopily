<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use RefreshDatabase;

    public function test_analytics_rejects_invalid_and_oversized_date_ranges(): void
    {
        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', [
            'name' => 'Date Range Store',
        ])->assertCreated()->json('data');
        $endpoint = "/api/v1/stores/{$store['slug']}/analytics/overview";

        $this->withToken($token)->getJson("{$endpoint}?from=not-a-date&to=2025-01-01")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('from');

        $this->withToken($token)->getJson("{$endpoint}?from=2025-02-01&to=2025-01-01")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('to');

        $this->withToken($token)->getJson("{$endpoint}?from=2025-01-01&to=2026-01-02")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('to');

        $this->withToken($token)->getJson("{$endpoint}?from=2025-01-01&to=2026-01-01")
            ->assertOk()
            ->assertJsonPath('data.range.from', '2025-01-01')
            ->assertJsonPath('data.range.to', '2026-01-01');
    }

    public function test_analytics_overview_is_strictly_tenant_scoped(): void
    {
        config(['services.midtrans.server_key' => 'SB-Mid-server-TESTKEY']);
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'tok',
                'redirect_url' => 'https://example.test/snap',
            ], 201),
        ]);

        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();
        $tokenA = $ownerA->createToken('a')->plainTextToken;
        $tokenB = $ownerB->createToken('b')->plainTextToken;

        $storeA = $this->withToken($tokenA)->postJson('/api/v1/auth/stores', ['name' => 'Store Alpha'])->assertCreated()->json('data');
        $storeB = $this->withToken($tokenB)->postJson('/api/v1/auth/stores', ['name' => 'Store Beta'])->assertCreated()->json('data');

        $prodB = $this->withToken($tokenB)->postJson("/api/v1/stores/{$storeB['slug']}/products", [
            'name' => 'Beta Item',
            'base_price' => 300000,
            'sku' => 'BETA-1',
            'stock' => 10,
        ])->assertCreated()->json('data');

        $checkoutB = $this->postJson("/api/v1/storefront/{$storeB['slug']}/checkout", [
            'customer_name' => 'Customer B',
            'customer_email' => 'custb@example.com',
            'shipping_address' => [
                'recipient' => 'Customer B',
                'phone' => '08123',
                'address' => 'Addr',
                'city' => 'City',
                'postal_code' => '11111',
            ],
            'items' => [
                ['product_variant_id' => $prodB['variants'][0]['id'], 'quantity' => 1],
            ],
        ])->assertCreated();

        $midId = $checkoutB->json('data.payment.midtrans_order_id');
        $sig = hash('sha512', $midId.'200'.'315000.00'.'SB-Mid-server-TESTKEY');

        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midId,
            'status_code' => '200',
            'gross_amount' => '315000.00',
            'transaction_status' => 'settlement',
            'transaction_id' => 'tx-b-1',
            'signature_key' => $sig,
        ])->assertOk();

        // Store A sees 0 revenue, Store B sees 315000
        $this->withToken($tokenA)->getJson("/api/v1/stores/{$storeA['slug']}/analytics/overview")
            ->assertOk()
            ->assertJsonPath('data.total_revenue', 0)
            ->assertJsonPath('data.paid_orders', 0);

        $this->withToken($tokenB)->getJson("/api/v1/stores/{$storeB['slug']}/analytics/overview")
            ->assertOk()
            ->assertJsonPath('data.total_revenue', 315000)
            ->assertJsonPath('data.paid_orders', 1)
            ->assertJsonPath('data.total_sales_units', 1);
    }
}
