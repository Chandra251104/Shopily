<?php

namespace Tests\Feature;

use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthAndStoreActivationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_with_store_and_store_is_immediately_active(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Maya Merchant',
            'email' => 'maya@example.com',
            'password' => 'Secret123!',
            'password_confirmation' => 'Secret123!',
            'store_name' => 'Maya Studio',
        ]);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.created_store.slug', 'maya-studio')
            ->assertJsonPath('data.created_store.status', Store::STATUS_ACTIVE);

        $this->assertDatabaseHas('stores', [
            'slug' => 'maya-studio',
            'status' => Store::STATUS_ACTIVE,
        ]);
    }

    public function test_platform_admin_can_suspend_store_independently_from_owner_user_account(): void
    {
        $admin = User::factory()->create(['is_platform_admin' => true, 'status' => User::STATUS_ACTIVE]);
        $owner = User::factory()->create(['status' => User::STATUS_ACTIVE]);

        $ownerToken = $owner->createToken('owner')->plainTextToken;

        $storeOne = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', [
            'name' => 'Alpha Shop',
        ])->assertCreated()->json('data');

        $storeTwo = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', [
            'name' => 'Beta Shop',
        ])->assertCreated()->json('data');

        $adminToken = $admin->createToken('admin')->plainTextToken;

        // Platform admin suspends Alpha Shop
        $this->withToken($adminToken)
            ->patchJson("/api/v1/platform/stores/{$storeOne['slug']}/status", [
                'status' => Store::STATUS_SUSPENDED,
                'reason' => 'Policy check',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', Store::STATUS_SUSPENDED);

        // Alpha Shop admin & storefront are blocked
        $this->withToken($ownerToken)->getJson("/api/v1/stores/{$storeOne['slug']}")->assertForbidden();
        $this->getJson("/api/v1/storefront/{$storeOne['slug']}")->assertForbidden();

        // Owner user remains active and Beta Shop remains fully accessible
        $this->withToken($ownerToken)->getJson('/api/v1/auth/me')->assertOk();
        $this->withToken($ownerToken)->getJson("/api/v1/stores/{$storeTwo['slug']}")->assertOk();
        $this->getJson("/api/v1/storefront/{$storeTwo['slug']}")->assertOk();

        // Platform admin reactivates Alpha Shop
        $this->withToken($adminToken)
            ->patchJson("/api/v1/platform/stores/{$storeOne['slug']}/status", [
                'status' => Store::STATUS_ACTIVE,
            ])
            ->assertOk()
            ->assertJsonPath('data.status', Store::STATUS_ACTIVE);

        $this->withToken($ownerToken)->getJson("/api/v1/stores/{$storeOne['slug']}")->assertOk();
    }

    public function test_suspending_user_blocks_login_and_revokes_tokens_without_changing_store_status(): void
    {
        $admin = User::factory()->create(['is_platform_admin' => true, 'status' => User::STATUS_ACTIVE]);
        $owner = User::factory()->create(['email' => 'owner@test.com', 'password' => 'Secret123!', 'status' => User::STATUS_ACTIVE]);

        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($ownerToken)->postJson('/api/v1/auth/stores', [
            'name' => 'Gamma Shop',
        ])->assertCreated()->json('data');

        $adminToken = $admin->createToken('admin')->plainTextToken;
        $this->withToken($adminToken)
            ->patchJson("/api/v1/platform/users/{$owner->id}/status", [
                'status' => User::STATUS_SUSPENDED,
            ])
            ->assertOk();

        // Login blocked
        $this->postJson('/api/v1/auth/login', [
            'email' => 'owner@test.com',
            'password' => 'Secret123!',
        ])->assertForbidden();

        // Old token revoked
        $this->withToken($ownerToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        // Store status remains active independently
        $this->assertDatabaseHas('stores', [
            'id' => $store['id'],
            'status' => Store::STATUS_ACTIVE,
        ]);
    }
}
