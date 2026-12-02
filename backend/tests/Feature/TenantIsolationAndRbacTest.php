<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\StorePermissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TenantIsolationAndRbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_store_owner_cannot_access_or_mutate_another_tenants_resources(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $tokenA = $ownerA->createToken('a')->plainTextToken;
        $tokenB = $ownerB->createToken('b')->plainTextToken;

        $storeA = $this->withToken($tokenA)->postJson('/api/v1/auth/stores', ['name' => 'Store A'])->assertCreated()->json('data');
        $storeB = $this->withToken($tokenB)->postJson('/api/v1/auth/stores', ['name' => 'Store B'])->assertCreated()->json('data');

        $catB = $this->withToken($tokenB)->postJson("/api/v1/stores/{$storeB['slug']}/categories", [
            'name' => 'Secret Category B',
        ])->assertCreated()->json('data');

        $prodB = $this->withToken($tokenB)->postJson("/api/v1/stores/{$storeB['slug']}/products", [
            'name' => 'Secret Product B',
            'category_id' => $catB['id'],
            'base_price' => 100000,
            'sku' => 'B-SKU-001',
            'stock' => 10,
        ])->assertCreated()->json('data');

        // Store A owner tries to access Store B admin route -> 403 Forbidden
        $this->withToken($tokenA)->getJson("/api/v1/stores/{$storeB['slug']}/products")->assertForbidden();

        // Store A owner tries to fetch Store B product ID under Store A's own route -> 404 Not Found
        $this->withToken($tokenA)->getJson("/api/v1/stores/{$storeA['slug']}/products/{$prodB['id']}")->assertNotFound();
        $this->withToken($tokenA)->putJson("/api/v1/stores/{$storeA['slug']}/products/{$prodB['id']}", [
            'name' => 'Hijacked',
        ])->assertNotFound();
        $this->withToken($tokenA)->deleteJson("/api/v1/stores/{$storeA['slug']}/products/{$prodB['id']}")->assertNotFound();

        // Store A inventory & analytics never return Store B items
        $this->withToken($tokenA)->getJson("/api/v1/stores/{$storeA['slug']}/products")
            ->assertOk()
            ->assertJsonCount(0, 'data.data');

        // Storefront of Store A cannot checkout a variant belonging to Store B
        $variantBId = $prodB['variants'][0]['id'];
        $this->postJson("/api/v1/storefront/{$storeA['slug']}/checkout", [
            'customer_name' => 'Attacker',
            'customer_email' => 'attacker@example.com',
            'shipping_address' => [
                'recipient' => 'Attacker',
                'phone' => '081234',
                'address' => 'Street 1',
                'city' => 'Jakarta',
                'postal_code' => '10000',
            ],
            'items' => [
                ['product_variant_id' => $variantBId, 'quantity' => 1],
            ],
        ])->assertUnprocessable();
    }

    public function test_staff_permissions_and_platform_admin_least_privilege(): void
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('owner')->plainTextToken;

        $store = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', ['name' => 'Scoped Store'])->assertCreated()->json('data');

        // Non-platform-admin blocked from /platform/*
        $this->withToken($ownerToken)->getJson('/api/v1/platform/dashboard')->assertForbidden();

        // Add staff with ONLY products.manage permission
        $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/staff", [
            'name' => 'Catalog Staff',
            'email' => 'catalog@store.com',
            'password' => 'StaffPass123!',
            'permissions' => [StorePermissions::PRODUCTS_MANAGE],
        ])->assertCreated();

        $staffUser = User::where('email', 'catalog@store.com')->firstOrFail();
        $staffToken = $staffUser->createToken('staff')->plainTextToken;

        // Allowed: create product
        $this->withToken($staffToken)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Allowed Item',
            'base_price' => 50000,
            'sku' => 'SC-001',
            'stock' => 5,
        ])->assertCreated();

        $this->withToken($staffToken)
            ->getJson("/api/v1/stores/{$store['slug']}/products")
            ->assertOk();

        // Denied: view orders, view customers, view analytics, manage staff, update store settings
        $this->withToken($staffToken)->getJson("/api/v1/stores/{$store['slug']}/orders")->assertForbidden();
        $this->withToken($staffToken)->getJson("/api/v1/stores/{$store['slug']}/customers")->assertForbidden();
        $this->withToken($staffToken)->getJson("/api/v1/stores/{$store['slug']}/analytics/overview")->assertForbidden();
        $this->withToken($staffToken)->getJson("/api/v1/stores/{$store['slug']}/staff")->assertForbidden();
        $this->withToken($staffToken)->putJson("/api/v1/stores/{$store['slug']}", ['name' => 'Renamed'])->assertForbidden();

        // Dashboard summary keeps its shape but only returns metrics granted to this staff role.
        $this->withToken($staffToken)->getJson("/api/v1/stores/{$store['slug']}/dashboard")
            ->assertOk()
            ->assertJsonPath('data.kpis.active_products', 1)
            ->assertJsonPath('data.kpis.revenue', 0)
            ->assertJsonPath('data.kpis.pending_orders', 0)
            ->assertJsonPath('data.kpis.total_customers', 0)
            ->assertJsonCount(0, 'data.low_stock_variants')
            ->assertJsonCount(0, 'data.recent_orders');
    }

    public function test_staff_without_products_manage_cannot_read_admin_catalog_but_storefront_remains_public(): void
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', [
            'name' => 'Public Catalog Store',
        ])->assertCreated()->json('data');

        $product = $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Listed Product',
            'base_price' => 12000,
            'sku' => 'LISTED-001',
            'stock' => 3,
        ])->assertCreated()->json('data');

        $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/staff", [
            'name' => 'Limited Staff',
            'email' => 'limited@store.com',
            'password' => 'UniqueStaffPass10!',
            'permissions' => [StorePermissions::CUSTOMERS_VIEW],
        ])->assertCreated();

        $staffToken = User::where('email', 'limited@store.com')->firstOrFail()
            ->createToken('staff')->plainTextToken;

        $this->withToken($staffToken)
            ->getJson("/api/v1/stores/{$store['slug']}/products")
            ->assertForbidden();
        $this->withToken($staffToken)
            ->getJson("/api/v1/stores/{$store['slug']}/products/{$product['id']}")
            ->assertForbidden();

        $this->getJson("/api/v1/storefront/{$store['slug']}/products")
            ->assertOk()
            ->assertJsonFragment(['name' => 'Listed Product']);
    }

    public function test_owner_must_set_staff_password_of_at_least_ten_characters_and_it_is_not_logged(): void
    {
        $owner = User::factory()->create();
        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', [
            'name' => 'Staff Password Store',
        ])->assertCreated()->json('data');

        $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/staff", [
            'name' => 'No Password',
            'email' => 'missing-password@store.com',
            'permissions' => [StorePermissions::CUSTOMERS_VIEW],
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/staff", [
            'name' => 'Short Password',
            'email' => 'short-password@store.com',
            'password' => 'short1234',
            'permissions' => [StorePermissions::CUSTOMERS_VIEW],
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $secret = 'OwnerChosenPassword10!';
        $response = $this->withToken($ownerToken)->postJson("/api/v1/stores/{$store['slug']}/staff", [
            'name' => 'Secure Staff',
            'email' => 'secure-staff@store.com',
            'password' => $secret,
            'permissions' => [StorePermissions::CUSTOMERS_VIEW],
        ])->assertCreated();

        $this->assertDatabaseMissing('users', [
            'email' => 'secure-staff@store.com',
            'password' => $secret,
        ]);
        $this->assertStringNotContainsString($secret, $response->getContent());
        $this->assertStringNotContainsString($secret, json_encode(\DB::table('activity_logs')->get()->toArray()));
    }
}
