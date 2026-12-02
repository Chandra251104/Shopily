<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class StoreOperationsAndPaymentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.midtrans.server_key' => 'SB-Mid-server-TESTKEY']);
    }

    public function test_cart_checkout_active_midtrans_verify_and_order_fulfillment_flow(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-tok-cart',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-cart',
            ], 201),
            'https://api.sandbox.midtrans.com/*' => Http::response([
                'status_code' => '200',
                'transaction_status' => 'settlement',
                'payment_type' => 'bank_transfer',
                'transaction_id' => 'mid-verify-001',
                'gross_amount' => '115000.00',
            ], 200),
        ]);

        $admin = User::factory()->create(['is_platform_admin' => true]);
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('owner')->plainTextToken;

        $store = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', ['name' => 'Cart Store'])->assertCreated()->json('data');
        $product = $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Ceramic Mug',
            'base_price' => 50000,
            'sku' => 'MUG-01',
            'stock' => 10,
        ])->assertCreated()->json('data');

        $variantId = $product['variants'][0]['id'];
        $cartToken = 'guest-cart-session-123';

        // Add to cart -> update quantity -> checkout from cart
        $cartRes = $this->withoutToken()
            ->withHeader('X-Cart-Token', $cartToken)
            ->postJson("/api/v1/storefront/{$store['slug']}/cart/items", [
                'product_variant_id' => $variantId,
                'quantity' => 1,
            ])->assertCreated();

        $cartItemId = $cartRes->json('data.items.0.id');

        $this->withHeader('X-Cart-Token', $cartToken)
            ->patchJson("/api/v1/storefront/{$store['slug']}/cart/items/{$cartItemId}", [
                'quantity' => 2,
            ])->assertOk()->assertJsonPath('data.subtotal', 100000);

        $checkout = $this->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Lina',
            'customer_email' => 'lina@example.com',
            'session_token' => $cartToken,
            'shipping_address' => [
                'recipient' => 'Lina',
                'phone' => '0812345',
                'address' => 'Jl. Braga 5',
                'city' => 'Bandung',
                'postal_code' => '40111',
            ],
        ])->assertCreated();

        $orderId = $checkout->json('data.order.id');
        $orderNumber = $checkout->json('data.order.order_number');

        // Verify payment via backend Midtrans Status API endpoint
        $this->withHeader('X-Order-Access-Token', $checkout->json('data.order_access_token'))
            ->postJson("/api/v1/storefront/{$store['slug']}/orders/{$orderNumber}/verify-payment")
            ->assertOk()
            ->assertJsonPath('data.order.status', Order::STATUS_PAID)
            ->assertJsonPath('data.order.payment_status', Order::PAYMENT_PAID);

        // Fulfillment transitions: paid -> processing -> shipped -> completed
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/stores/{$store['slug']}/orders/{$orderId}/status", ['status' => Order::STATUS_PROCESSING])
            ->assertOk();

        // Invalid jump directly to completed from processing rejected
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/stores/{$store['slug']}/orders/{$orderId}/status", ['status' => Order::STATUS_COMPLETED])
            ->assertUnprocessable();

        $this->withToken($ownerToken)
            ->patchJson("/api/v1/stores/{$store['slug']}/orders/{$orderId}/status", ['status' => Order::STATUS_SHIPPED])
            ->assertOk();

        $this->withToken($ownerToken)
            ->patchJson("/api/v1/stores/{$store['slug']}/orders/{$orderId}/status", ['status' => Order::STATUS_COMPLETED])
            ->assertOk()
            ->assertJsonPath('data.status', Order::STATUS_COMPLETED);

        // Platform admin sees transaction tagged with store_id & order_id
        $adminToken = $admin->createToken('admin')->plainTextToken;
        $this->withToken($adminToken)
            ->getJson("/api/v1/platform/transactions?store_id={$store['id']}")
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.store_id', $store['id'])
            ->assertJsonPath('data.data.0.order_id', $orderId);

        $this->assertEquals(8, ProductVariant::withoutGlobalScopes()->findOrFail($variantId)->stock);
    }
}
