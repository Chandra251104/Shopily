<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OrderAccessSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.midtrans.server_key' => 'SB-Mid-server-TESTKEY']);
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-order-access-test',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/test',
            ], 201),
            'https://api.sandbox.midtrans.com/*' => Http::response([
                'status_code' => '200',
                'transaction_status' => 'settlement',
                'payment_type' => 'bank_transfer',
                'transaction_id' => 'mid-order-access-test',
                'gross_amount' => '115000.00',
            ], 200),
        ]);
    }

    public function test_guest_can_read_order_with_private_token_but_email_alone_is_rejected(): void
    {
        [$storeSlug, $orderNumber, $accessToken] = $this->createGuestOrder();
        $url = "/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}";

        $this->getJson("{$url}?email=buyer@example.test")
            ->assertForbidden();

        $this->withHeader('X-Order-Access-Token', 'wrong-token')
            ->getJson($url)
            ->assertForbidden();

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.order_number', $orderNumber)
            ->assertJsonMissingPath('data.order_access_token_hash');
    }

    public function test_payment_verification_requires_order_access_and_keeps_midtrans_sync_working(): void
    {
        [$storeSlug, $orderNumber, $accessToken] = $this->createGuestOrder();
        $url = "/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}/verify-payment";

        $this->postJson($url)->assertForbidden();

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->postJson($url)
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', Order::PAYMENT_PAID)
            ->assertJsonPath('data.payment.transaction_status', 'settlement');
    }

    public function test_order_lookup_rate_limits_repeated_unauthorized_attempts(): void
    {
        [$storeSlug, $orderNumber] = $this->createGuestOrder();
        $url = "/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}";

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $this->getJson($url)->assertForbidden();
        }

        $this->getJson($url)->assertStatus(429);
    }

    public function test_order_access_token_works_before_its_thirty_day_expiration(): void
    {
        [$storeSlug, $orderNumber, $accessToken] = $this->createGuestOrder();
        $this->travelTo(now()->addDays(29));

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson("/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}")
            ->assertOk();
    }

    public function test_order_access_token_is_rejected_after_thirty_days(): void
    {
        [$storeSlug, $orderNumber, $accessToken] = $this->createGuestOrder();
        $this->travelTo(now()->addDays(31));

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson("/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}")
            ->assertForbidden();
    }

    public function test_linked_account_owner_can_revoke_token_and_token_is_then_rejected(): void
    {
        [$store, $orderNumber, $accessToken, $userToken] = $this->createLinkedCustomerOrder();
        $baseUrl = "/api/v1/storefront/{$store->slug}/orders/{$orderNumber}";

        $this->withToken($userToken)
            ->postJson("{$baseUrl}/revoke-access-token")
            ->assertOk();

        $this->assertNotNull(Order::query()->where('order_number', $orderNumber)->firstOrFail()->order_access_token_revoked_at);

        $this->withoutToken()->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson($baseUrl)
            ->assertForbidden();

        // Revoking the guest token does not remove the linked account's order history access.
        $this->withToken($userToken)
            ->getJson($baseUrl)
            ->assertOk();
    }

    public function test_another_user_cannot_revoke_order_token(): void
    {
        [$store, $orderNumber, $accessToken] = $this->createGuestOrder();
        $otherUser = User::factory()->create();
        $otherToken = $otherUser->createToken('other-user')->plainTextToken;
        $baseUrl = "/api/v1/storefront/{$store}/orders/{$orderNumber}";

        $this->withToken($otherToken)
            ->postJson("{$baseUrl}/revoke-access-token")
            ->assertForbidden();

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson($baseUrl)
            ->assertOk();
    }

    public function test_token_cannot_be_used_or_revoked_through_another_store(): void
    {
        [$storeA, $orderNumber, $accessToken, $userToken] = $this->createLinkedCustomerOrder();
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('second-store-owner')->plainTextToken;
        $storeBData = $this->withToken($ownerToken)
            ->postJson('/api/v1/auth/stores', ['name' => 'Second Store Access Test'])
            ->assertCreated()
            ->json('data');
        $storeBSlug = $storeBData['slug'];
        $crossStoreUrl = "/api/v1/storefront/{$storeBSlug}/orders/{$orderNumber}";

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson($crossStoreUrl)
            ->assertNotFound();

        $this->withToken($userToken)
            ->postJson("{$crossStoreUrl}/revoke-access-token")
            ->assertNotFound();

        $this->withoutToken()->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson("/api/v1/storefront/{$storeA->slug}/orders/{$orderNumber}")
            ->assertOk();
    }

    public function test_legacy_order_without_token_remains_unavailable_to_guest_capability_access(): void
    {
        [$storeSlug, $orderNumber, $accessToken] = $this->createGuestOrder();
        Order::query()->where('order_number', $orderNumber)->update([
            'order_access_token_hash' => null,
            'order_access_token_expires_at' => null,
        ]);

        $this->withHeader('X-Order-Access-Token', $accessToken)
            ->getJson("/api/v1/storefront/{$storeSlug}/orders/{$orderNumber}")
            ->assertForbidden();
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function createGuestOrder(): array
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('order-access-test')->plainTextToken;
        $store = $this->withToken($ownerToken)
            ->postJson('/api/v1/auth/stores', ['name' => 'Order Access Store'])
            ->assertCreated()
            ->json('data');

        $product = $this->withToken($ownerToken)
            ->postJson("/api/v1/stores/{$store['slug']}/products", [
                'name' => 'Test Product',
                'base_price' => 100000,
                'sku' => 'ORDER-ACCESS-1',
                'stock' => 5,
            ])
            ->assertCreated()
            ->json('data');

        $checkout = $this->withoutToken()->postJson("/api/v1/storefront/{$store['slug']}/checkout", [
            'customer_name' => 'Guest Buyer',
            'customer_email' => 'buyer@example.test',
            'shipping_address' => [
                'recipient' => 'Guest Buyer',
                'phone' => '0812345678',
                'address' => 'Test Street 1',
                'city' => 'Bandung',
                'postal_code' => '40111',
            ],
            'items' => [
                ['product_variant_id' => $product['variants'][0]['id'], 'quantity' => 1],
            ],
        ])->assertCreated();

        return [
            $store['slug'],
            $checkout->json('data.order.order_number'),
            $checkout->json('data.order_access_token'),
        ];
    }

    /** @return array{0: Store, 1: string, 2: string, 3: string} */
    private function createLinkedCustomerOrder(): array
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('linked-order-store-owner')->plainTextToken;
        $storeData = $this->withToken($ownerToken)
            ->postJson('/api/v1/auth/stores', ['name' => 'Linked Order Access Store'])
            ->assertCreated()
            ->json('data');
        $product = $this->withToken($ownerToken)
            ->postJson("/api/v1/stores/{$storeData['slug']}/products", [
                'name' => 'Linked Order Test Product',
                'base_price' => 100000,
                'sku' => 'LINKED-ORDER-ACCESS',
                'stock' => 5,
            ])
            ->assertCreated()
            ->json('data');
        $store = Store::query()->whereKey($storeData['id'])->firstOrFail();
        $customer = User::factory()->create([
            'email' => 'linked-customer@example.test',
            'email_verified_at' => now(),
        ]);
        $customerToken = $customer->createToken('linked-customer')->plainTextToken;
        $checkout = $this->withToken($customerToken)
            ->postJson("/api/v1/storefront/{$store->slug}/checkout", [
                'customer_name' => 'Linked Customer',
                'customer_email' => 'linked-customer@example.test',
                'shipping_address' => [
                    'recipient' => 'Linked Customer',
                    'phone' => '0812345678',
                    'address' => 'Test Street 1',
                    'city' => 'Bandung',
                    'postal_code' => '40111',
                ],
                'items' => [
                    ['product_variant_id' => $product['variants'][0]['id'], 'quantity' => 1],
                ],
            ])
            ->assertCreated();

        $this->assertEquals(now()->addDays(30)->timestamp, Order::query()
            ->where('order_number', $checkout->json('data.order.order_number'))
            ->firstOrFail()
            ->order_access_token_expires_at
            ->timestamp);

        return [
            $store,
            $checkout->json('data.order.order_number'),
            $checkout->json('data.order_access_token'),
            $customerToken,
        ];
    }
}
