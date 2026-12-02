<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class InventoryAndCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.midtrans.server_key' => 'SB-Mid-server-TESTKEY']);
        config(['services.midtrans.client_key' => 'SB-Mid-client-TESTKEY']);
    }

    public function test_negative_stock_is_prevented_on_adjustment_and_checkout(): void
    {
        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;

        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', ['name' => 'Stock Store'])->assertCreated()->json('data');
        $product = $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Mouse Pro',
            'base_price' => 250000,
            'sku' => 'MS-01',
            'stock' => 3,
        ])->assertCreated()->json('data');

        $variantId = $product['variants'][0]['id'];

        // Manual adjustment below 0 rejected
        $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/inventory/adjust", [
            'product_variant_id' => $variantId,
            'quantity_change' => -5,
            'notes' => 'Invalid deduction',
        ])->assertUnprocessable();

        // Checkout exceeding available stock rejected
        $this->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Buyer',
            'customer_email' => 'buyer@example.com',
            'shipping_address' => [
                'recipient' => 'Buyer',
                'phone' => '08123456',
                'address' => 'Jl. Merdeka 1',
                'city' => 'Bandung',
                'postal_code' => '40111',
            ],
            'items' => [
                ['product_variant_id' => $variantId, 'quantity' => 5],
            ],
        ])->assertUnprocessable();

        $this->assertEquals(3, ProductVariant::withoutGlobalScopes()->findOrFail($variantId)->stock);
    }

    public function test_checkout_midtrans_snap_and_webhook_signature_lifecycle(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-token-12345',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-12345',
            ], 201),
        ]);

        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;

        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', ['name' => 'Snap Store'])->assertCreated()->json('data');
        $product = $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Headset X',
            'base_price' => 200000,
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'sku' => 'HS-01',
            'stock' => 10,
        ])->assertCreated()->json('data');

        $variantId = $product['variants'][0]['id'];

        $checkout = $this->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Andi Buyer',
            'customer_email' => 'andi@example.com',
            'shipping_address' => [
                'recipient' => 'Andi Buyer',
                'phone' => '0812999888',
                'address' => 'Jl. Sudirman 10',
                'city' => 'Jakarta',
                'postal_code' => '12190',
            ],
            'items' => [
                ['product_variant_id' => $variantId, 'quantity' => 2],
            ],
        ]);

        // 2 * 180,000 (10% off 200,000) + 15,000 shipping = 375,000
        $checkout->assertCreated()
            ->assertJsonPath('data.order.grand_total', '375000.00')
            ->assertJsonPath('data.payment.snap_token', 'snap-token-12345');

        $midtransOrderId = $checkout->json('data.payment.midtrans_order_id');
        $orderNumber = $checkout->json('data.order.order_number');

        // Stock decremented from 10 to 8
        $this->assertEquals(8, ProductVariant::withoutGlobalScopes()->findOrFail($variantId)->stock);

        // Invalid signature webhook rejected
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => '200',
            'gross_amount' => '375000.00',
            'transaction_status' => 'settlement',
            'signature_key' => 'tampered-signature',
        ])->assertForbidden();

        // Valid signature webhook updates payment & order to paid
        $validSignature = hash('sha512', $midtransOrderId.'200'.'375000.00'.'SB-Mid-server-TESTKEY');
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => '200',
            'gross_amount' => '375000.00',
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
            'transaction_id' => 'mid-tx-001',
            'signature_key' => $validSignature,
        ])->assertOk();

        $this->assertDatabaseHas('orders', [
            'order_number' => $orderNumber,
            'status' => Order::STATUS_PAID,
            'payment_status' => Order::PAYMENT_PAID,
        ]);

        foreach (['pending', 'deny', 'cancel', 'expire'] as $index => $lateStatus) {
            $statusCode = (string) (210 + $index);
            $transactionId = "late-paid-{$lateStatus}";
            $signature = hash('sha512', $midtransOrderId.$statusCode.'375000.00'.'SB-Mid-server-TESTKEY');

            $this->postJson('/api/v1/webhooks/midtrans', [
                'order_id' => $midtransOrderId,
                'status_code' => $statusCode,
                'gross_amount' => '375000.00',
                'transaction_status' => $lateStatus,
                'transaction_id' => $transactionId,
                'signature_key' => $signature,
            ])->assertOk();

            $this->assertDatabaseHas('payment_events', [
                'event_key' => "{$midtransOrderId}:{$lateStatus}:{$statusCode}:{$transactionId}",
                'transaction_status' => $lateStatus,
            ]);
            $this->assertDatabaseHas('orders', [
                'order_number' => $orderNumber,
                'status' => Order::STATUS_PAID,
                'payment_status' => Order::PAYMENT_PAID,
            ]);
            $this->assertSame('settlement', Payment::where('midtrans_order_id', $midtransOrderId)->value('transaction_status'));
        }

        $refundStatusCode = '220';
        $refundTransactionId = 'mid-tx-refund-001';
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => $refundStatusCode,
            'gross_amount' => '375000.00',
            'transaction_status' => 'refund',
            'transaction_id' => $refundTransactionId,
            'signature_key' => hash('sha512', $midtransOrderId.$refundStatusCode.'375000.00'.'SB-Mid-server-TESTKEY'),
        ])->assertOk();

        foreach (['pending', 'deny', 'cancel', 'expire'] as $index => $lateStatus) {
            $statusCode = (string) (230 + $index);
            $transactionId = "late-refunded-{$lateStatus}";
            $signature = hash('sha512', $midtransOrderId.$statusCode.'375000.00'.'SB-Mid-server-TESTKEY');

            $this->postJson('/api/v1/webhooks/midtrans', [
                'order_id' => $midtransOrderId,
                'status_code' => $statusCode,
                'gross_amount' => '375000.00',
                'transaction_status' => $lateStatus,
                'transaction_id' => $transactionId,
                'signature_key' => $signature,
            ])->assertOk();

            $this->assertDatabaseHas('payment_events', [
                'event_key' => "{$midtransOrderId}:{$lateStatus}:{$statusCode}:{$transactionId}",
                'transaction_status' => $lateStatus,
            ]);
            $this->assertDatabaseHas('orders', [
                'order_number' => $orderNumber,
                'payment_status' => Order::PAYMENT_REFUNDED,
            ]);
            $this->assertSame('refund', Payment::where('midtrans_order_id', $midtransOrderId)->value('transaction_status'));
        }

        // Duplicate webhook is idempotent (customer total_orders remains 1)
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => '200',
            'gross_amount' => '375000.00',
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
            'transaction_id' => 'mid-tx-001',
            'signature_key' => $validSignature,
        ])->assertOk();

        $this->assertDatabaseHas('customers', [
            'store_id' => $store['id'],
            'email' => 'andi@example.com',
            'total_orders' => 1,
        ]);
    }

    public function test_checkout_rolls_back_order_and_stock_when_midtrans_snap_creation_fails(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'message' => 'Snap unavailable',
            ], 500),
        ]);

        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', [
            'name' => 'Snap Failure Store',
        ])->assertCreated()->json('data');
        $product = $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Snap Failure Product',
            'base_price' => 50000,
            'sku' => 'SNAP-FAIL-1',
            'stock' => 4,
        ])->assertCreated()->json('data');

        $this->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Buyer',
            'customer_email' => 'snap-failure@example.com',
            'shipping_address' => [
                'recipient' => 'Buyer',
                'phone' => '0812345678',
                'address' => 'Test Street',
                'city' => 'Jakarta',
                'postal_code' => '10000',
            ],
            'items' => [
                ['product_variant_id' => $product['variants'][0]['id'], 'quantity' => 2],
            ],
        ])->assertStatus(502)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Checkout could not initialize payment. No order was placed and reserved stock was restored. Please try again.');

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('payments', 0);
        $this->assertDatabaseMissing('customers', ['email' => 'snap-failure@example.com']);
        $this->assertSame(4, ProductVariant::withoutGlobalScopes()->findOrFail($product['variants'][0]['id'])->stock);
    }

    public function test_expired_payment_webhook_cancels_order_and_restores_inventory(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-token-exp',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-exp',
            ], 201),
        ]);

        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;

        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', ['name' => 'Expire Store'])->assertCreated()->json('data');
        $product = $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Desk Mat',
            'base_price' => 100000,
            'sku' => 'DM-01',
            'stock' => 5,
        ])->assertCreated()->json('data');

        $variantId = $product['variants'][0]['id'];

        $checkout = $this->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Eko',
            'customer_email' => 'eko@example.com',
            'shipping_address' => [
                'recipient' => 'Eko',
                'phone' => '0812000',
                'address' => 'Jl. Asia Afrika',
                'city' => 'Bandung',
                'postal_code' => '40112',
            ],
            'items' => [
                ['product_variant_id' => $variantId, 'quantity' => 2],
            ],
        ])->assertCreated();

        $this->assertEquals(3, ProductVariant::withoutGlobalScopes()->findOrFail($variantId)->stock);

        $midtransOrderId = $checkout->json('data.payment.midtrans_order_id');
        $sig = hash('sha512', $midtransOrderId.'202'.'215000.00'.'SB-Mid-server-TESTKEY');

        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => '202',
            'gross_amount' => '215000.00',
            'transaction_status' => 'expire',
            'transaction_id' => 'mid-tx-exp',
            'signature_key' => $sig,
        ])->assertOk();

        // Stock restored back to 5
        $this->assertEquals(5, ProductVariant::withoutGlobalScopes()->findOrFail($variantId)->stock);
        $this->assertDatabaseHas('orders', [
            'order_number' => $checkout->json('data.order.order_number'),
            'status' => Order::STATUS_CANCELLED,
            'payment_status' => Order::PAYMENT_EXPIRED,
        ]);
    }
}
