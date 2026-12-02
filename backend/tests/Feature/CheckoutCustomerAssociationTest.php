<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Order;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CheckoutCustomerAssociationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.midtrans.server_key' => 'SB-Mid-server-TESTKEY']);
        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-customer-test-token',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/test',
            ], 201),
        ]);
    }

    public function test_verified_matching_account_email_is_associated_and_order_appears_in_history(): void
    {
        [$store, $variantId] = $this->createStoreAndVariant('Verified Match Store', 'VERIFIED-MATCH');
        $customerUser = User::factory()->create(['email' => 'buyer@example.test', 'email_verified_at' => now()]);
        $token = $customerUser->createToken('customer')->plainTextToken;

        $checkout = $this->checkout($store, $variantId, 'buyer@example.test', $token);

        $this->assertDatabaseHas('customers', [
            'store_id' => $store->id,
            'email' => 'buyer@example.test',
            'user_id' => $customerUser->id,
        ]);

        $this->withToken($token)
            ->getJson("/api/v1/storefront/{$store->slug}/my-orders")
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.order_number', $checkout->json('data.order.order_number'));
    }

    public function test_authenticated_checkout_with_different_email_does_not_claim_guest_profile_or_history(): void
    {
        [$store, $variantId] = $this->createStoreAndVariant('Different Email Store', 'DIFFERENT-EMAIL');
        $this->checkout($store, $variantId, 'guest@example.test');

        $loggedInUser = User::factory()->create(['email' => 'account@example.test']);
        $token = $loggedInUser->createToken('customer')->plainTextToken;
        $this->checkout($store, $variantId, 'guest@example.test', $token, 'Updated Guest Name');

        $this->assertDatabaseHas('customers', [
            'store_id' => $store->id,
            'email' => 'guest@example.test',
            'user_id' => null,
        ]);

        $this->withToken($token)
            ->getJson("/api/v1/storefront/{$store->slug}/my-orders")
            ->assertOk()
            ->assertJsonCount(0, 'data.data');
    }

    public function test_unverified_account_email_is_not_associated_automatically(): void
    {
        [$store, $variantId] = $this->createStoreAndVariant('Unverified Email Store', 'UNVERIFIED-EMAIL');
        $customerUser = User::factory()->unverified()->create(['email' => 'unverified@example.test']);
        $token = $customerUser->createToken('customer')->plainTextToken;

        $checkout = $this->checkout($store, $variantId, 'unverified@example.test', $token);

        $this->assertDatabaseHas('customers', [
            'store_id' => $store->id,
            'email' => 'unverified@example.test',
            'user_id' => null,
        ]);

        $this->withToken($token)
            ->getJson("/api/v1/storefront/{$store->slug}/my-orders")
            ->assertOk()
            ->assertJsonCount(0, 'data.data');

        $this->assertNotEmpty($checkout->json('data.order_access_token'));
    }

    public function test_checkout_rejects_profile_linked_to_another_account_without_mutating_it_or_adding_order(): void
    {
        [$store, $variantId] = $this->createStoreAndVariant('Linked Profile Store', 'LINKED-PROFILE');
        $firstOrder = $this->checkout($store, $variantId, 'claimed@example.test');
        $victim = User::factory()->create(['email' => 'victim-account@example.test']);
        $intruder = User::factory()->create(['email' => 'intruder@example.test']);
        $customer = Customer::query()->where('store_id', $store->id)->where('email', 'claimed@example.test')->firstOrFail();
        $customer->update([
            'user_id' => $victim->id,
            'name' => 'Original Profile Name',
            'phone' => '0800111222',
            'default_address' => ['address' => 'Original Address'],
        ]);
        $orderCountBefore = Order::query()->where('store_id', $store->id)->count();
        $token = $intruder->createToken('intruder')->plainTextToken;

        $this->checkout($store, $variantId, 'claimed@example.test', $token)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('customer_email');

        $this->assertSame($orderCountBefore, Order::query()->where('store_id', $store->id)->count());
        $this->assertDatabaseHas('customers', [
            'id' => $customer->id,
            'user_id' => $victim->id,
            'name' => 'Original Profile Name',
            'phone' => '0800111222',
        ]);
        $this->assertSame(['address' => 'Original Address'], $customer->fresh()->default_address);

        $victimToken = $victim->createToken('victim')->plainTextToken;
        $this->withToken($victimToken)
            ->getJson("/api/v1/storefront/{$store->slug}/my-orders")
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.order_number', $firstOrder->json('data.order.order_number'));
    }

    public function test_guest_checkout_works_and_customer_profiles_are_isolated_per_store(): void
    {
        [$storeA, $variantA] = $this->createStoreAndVariant('Tenant Association A', 'TENANT-A-SKU');
        [$storeB] = $this->createStoreAndVariant('Tenant Association B', 'TENANT-B-SKU');
        $customerUser = User::factory()->create(['email' => 'shared@example.test', 'email_verified_at' => now()]);
        $otherUser = User::factory()->create();
        $storeBCustomer = Customer::create([
            'store_id' => $storeB->id,
            'user_id' => $otherUser->id,
            'name' => 'Other Tenant Customer',
            'email' => 'shared@example.test',
            'phone' => '0800999888',
            'default_address' => ['address' => 'Store B Address'],
        ]);
        $token = $customerUser->createToken('customer')->plainTextToken;

        $guestCheckout = $this->checkout($storeA, $variantA, 'guest-only@example.test');
        $guestCheckout->assertCreated();
        $this->assertDatabaseHas('customers', [
            'store_id' => $storeA->id,
            'email' => 'guest-only@example.test',
            'user_id' => null,
        ]);

        $tenantCheckout = $this->checkout($storeA, $variantA, 'shared@example.test', $token);
        $tenantCheckout->assertCreated();

        $this->assertDatabaseHas('customers', [
            'store_id' => $storeA->id,
            'email' => 'shared@example.test',
            'user_id' => $customerUser->id,
        ]);
        $this->assertSame($otherUser->id, $storeBCustomer->fresh()->user_id);
        $this->assertSame('Other Tenant Customer', $storeBCustomer->fresh()->name);
        $this->assertSame(['address' => 'Store B Address'], $storeBCustomer->fresh()->default_address);
    }

    private function createStoreAndVariant(string $storeName, string $sku): array
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('store-owner')->plainTextToken;
        $storeData = $this->withToken($ownerToken)
            ->postJson('/api/v1/auth/stores', ['name' => $storeName])
            ->assertCreated()
            ->json('data');
        $store = Store::query()->whereKey($storeData['id'])->firstOrFail();
        $product = $this->withToken($ownerToken)
            ->postJson("/api/v1/stores/{$store->slug}/products", [
                'name' => 'Checkout Test Product',
                'base_price' => 10000,
                'sku' => $sku,
                'stock' => 100,
            ])
            ->assertCreated()
            ->json('data');

        return [$store, $product['variants'][0]['id']];
    }

    private function checkout(Store $store, int $variantId, string $email, ?string $token = null, string $name = 'Checkout Buyer'): \Illuminate\Testing\TestResponse
    {
        $payload = [
            'customer_name' => $name,
            'customer_email' => $email,
            'customer_phone' => '0812345678',
            'shipping_address' => [
                'recipient' => $name,
                'phone' => '0812345678',
                'address' => 'Test Address',
                'city' => 'Bandung',
                'postal_code' => '40111',
            ],
            'items' => [
                ['product_variant_id' => $variantId, 'quantity' => 1],
            ],
        ];

        if ($token) {
            return $this->withToken($token)->postJson("/api/v1/storefront/{$store->slug}/checkout", $payload);
        }

        return $this->withoutToken()->postJson("/api/v1/storefront/{$store->slug}/checkout", $payload);
    }
}
