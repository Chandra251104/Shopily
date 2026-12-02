<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SubscriptionPlanLimitsTest extends TestCase
{
    use RefreshDatabase;

    public function test_starter_plan_allows_250_products_and_one_additional_staff_member(): void
    {
        [$store, $token] = $this->createStore('Starter Limits');
        $this->insertProducts($store['id'], 249);

        $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Starter Product 250',
            'base_price' => 10000,
            'sku' => 'STARTER-250',
        ])->assertCreated();

        $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Starter Product 251',
            'base_price' => 10000,
            'sku' => 'STARTER-251',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'Starter plan allows up to 250 products. Upgrade your plan to add more.');

        $this->addStaff($token, $store['slug'], 'starter-staff@example.test')
            ->assertCreated();

        $this->addStaff($token, $store['slug'], 'starter-staff-2@example.test')
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Starter plan allows up to 1 additional staff member. Upgrade your plan to add more.');
    }

    public function test_growth_plan_allows_2000_products_and_five_additional_staff_members(): void
    {
        [$store, $token] = $this->createStore('Growth Limits');
        $this->withToken($token)->putJson("/api/v1/stores/{$store['slug']}", ['plan' => 'growth'])
            ->assertOk()
            ->assertJsonPath('data.plan', 'growth');

        $this->insertProducts($store['id'], 1999);
        $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Growth Product 2000',
            'base_price' => 10000,
            'sku' => 'GROWTH-2000',
        ])->assertCreated();

        $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Growth Product 2001',
            'base_price' => 10000,
            'sku' => 'GROWTH-2001',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'Growth plan allows up to 2000 products. Upgrade your plan to add more.');

        for ($i = 1; $i <= 5; $i++) {
            $this->addStaff($token, $store['slug'], "growth-staff-{$i}@example.test")
                ->assertCreated();
        }

        $this->addStaff($token, $store['slug'], 'growth-staff-6@example.test')
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Growth plan allows up to 5 additional staff members. Upgrade your plan to add more.');
    }

    /** @return array{0: array<string, mixed>, 1: string} */
    private function createStore(string $name): array
    {
        $owner = User::factory()->create();
        $token = $owner->createToken('subscription-tests')->plainTextToken;
        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', ['name' => $name])
            ->assertCreated()
            ->json('data');

        return [$store, $token];
    }

    private function insertProducts(int $storeId, int $count): void
    {
        $now = now();
        for ($offset = 0; $offset < $count; $offset += 200) {
            $rows = [];
            $end = min($offset + 200, $count);
            for ($i = $offset; $i < $end; $i++) {
                $rows[] = [
                    'store_id' => $storeId,
                    'name' => "Quota Product {$i}",
                    'slug' => "quota-product-{$i}",
                    'status' => 'draft',
                    'base_price' => 10000,
                    'discount_type' => 'none',
                    'discount_value' => 0,
                    'has_variants' => false,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            DB::table('products')->insert($rows);
        }
    }

    private function addStaff(string $token, string $slug, string $email): \Illuminate\Testing\TestResponse
    {
        return $this->withToken($token)->postJson("/api/v1/stores/{$slug}/staff", [
            'name' => 'Quota Staff',
            'email' => $email,
            'password' => 'StaffPass123!',
            'permissions' => ['products.manage'],
        ]);
    }
}
