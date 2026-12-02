<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Customer;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Models\StoreMember;
use App\Models\User;
use App\Support\StorePermissions;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Platform Super Admin
        $admin = User::updateOrCreate(
            ['email' => 'admin@storeos.local'],
            [
                'name' => 'StoreOS Super Admin',
                'password' => 'Password123!',
                'is_platform_admin' => true,
                'status' => User::STATUS_ACTIVE,
            ]
        );

        PlatformSetting::updateOrCreate(
            ['key' => 'platform_name'],
            ['value' => 'StoreOS Commerce Cloud', 'description' => 'Global SaaS brand name', 'updated_by' => $admin->id]
        );

        // 2. Store Owners & Demo Stores
        $owner1 = User::updateOrCreate(
            ['email' => 'merchant@technova.local'],
            ['name' => 'Raka Pratama', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        $staff1 = User::updateOrCreate(
            ['email' => 'staff@technova.local'],
            ['name' => 'Sinta Wijaya', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        $owner2 = User::updateOrCreate(
            ['email' => 'owner@kopinusantara.local'],
            ['name' => 'Budi Santoso', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        User::updateOrCreate(
            ['email' => 'customer@storeos.local'],
            ['name' => 'Dina Kusuma', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        $store1 = Store::updateOrCreate(
            ['slug' => 'technova'],
            [
                'owner_id' => $owner1->id,
                'name' => 'TechNova Gadgets',
                'description' => 'Modern mechanical keyboards, audio gear, and workspace accessories.',
                'email' => 'hello@technova.local',
                'phone' => '081234567890',
                'address' => 'Jl. Sudirman No. 45, Jakarta Selatan',
                'currency' => 'IDR',
                'status' => Store::STATUS_ACTIVE,
                'settings' => ['flat_shipping_fee' => 15000, 'low_stock_threshold' => 5],
            ]
        );

        StoreMember::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'user_id' => $owner1->id],
            ['role' => StoreMember::ROLE_OWNER, 'permissions' => StorePermissions::all(), 'status' => StoreMember::STATUS_ACTIVE]
        );

        StoreMember::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'user_id' => $staff1->id],
            [
                'role' => StoreMember::ROLE_STAFF,
                'permissions' => [StorePermissions::PRODUCTS_MANAGE, StorePermissions::INVENTORY_MANAGE, StorePermissions::ORDERS_MANAGE],
                'status' => StoreMember::STATUS_ACTIVE,
            ]
        );

        $store2 = Store::updateOrCreate(
            ['slug' => 'kopi-nusantara'],
            [
                'owner_id' => $owner2->id,
                'name' => 'Kopi Nusantara Roastery',
                'description' => 'Single-origin Indonesian specialty coffee beans roasted fresh weekly.',
                'email' => 'order@kopinusantara.local',
                'phone' => '081987654321',
                'address' => 'Jl. Dago No. 18, Bandung',
                'currency' => 'IDR',
                'status' => Store::STATUS_ACTIVE,
                'settings' => ['flat_shipping_fee' => 12000, 'low_stock_threshold' => 5],
            ]
        );

        StoreMember::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store2->id, 'user_id' => $owner2->id],
            ['role' => StoreMember::ROLE_OWNER, 'permissions' => StorePermissions::all(), 'status' => StoreMember::STATUS_ACTIVE]
        );

        // 3. Seed Catalog for Store 1
        $catKeyboards = Category::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'slug' => 'keyboards'],
            ['name' => 'Mechanical Keyboards', 'is_active' => true]
        );

        $prodKb = Product::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'slug' => 'nova75-pro-keyboard'],
            [
                'category_id' => $catKeyboards->id,
                'name' => 'Nova75 Pro Wireless Keyboard',
                'description' => 'Gasket-mount 75% wireless mechanical keyboard with hot-swappable PCB.',
                'status' => Product::STATUS_ACTIVE,
                'base_price' => 1250000,
                'discount_type' => Product::DISCOUNT_PERCENTAGE,
                'discount_value' => 10,
                'has_variants' => true,
            ]
        );

        $varLinear = ProductVariant::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'sku' => 'TN-N75-LIN'],
            [
                'product_id' => $prodKb->id,
                'name' => 'Obsidian Black / Linear',
                'options' => ['color' => 'Black', 'switch' => 'Linear'],
                'price' => 1250000,
                'stock' => 24,
                'low_stock_threshold' => 5,
            ]
        );

        $varTactile = ProductVariant::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'sku' => 'TN-N75-TAC'],
            [
                'product_id' => $prodKb->id,
                'name' => 'Mist White / Tactile',
                'options' => ['color' => 'White', 'switch' => 'Tactile'],
                'price' => 1290000,
                'stock' => 4,
                'low_stock_threshold' => 5,
            ]
        );

        // 4. Seed Catalog for Store 2
        $catBeans = Category::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store2->id, 'slug' => 'single-origin'],
            ['name' => 'Single Origin Beans', 'is_active' => true]
        );

        $prodGayo = Product::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store2->id, 'slug' => 'aceh-gayo-natural-250g'],
            [
                'category_id' => $catBeans->id,
                'name' => 'Aceh Gayo Natural 250g',
                'description' => 'Berry, dark chocolate, and clean caramel finish.',
                'status' => Product::STATUS_ACTIVE,
                'base_price' => 115000,
                'discount_type' => Product::DISCOUNT_NONE,
                'discount_value' => 0,
                'has_variants' => false,
            ]
        );

        ProductVariant::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store2->id, 'sku' => 'KN-GAYO-250'],
            [
                'product_id' => $prodGayo->id,
                'name' => 'Whole Bean 250g',
                'price' => 115000,
                'stock' => 40,
                'low_stock_threshold' => 8,
            ]
        );

        // 5. Sample Paid Order for Analytics Showcase on Store 1
        $customer1 = Customer::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'email' => 'dina@example.com'],
            [
                'name' => 'Dina Kusuma',
                'phone' => '08111222333',
                'total_orders' => 1,
                'total_spent' => 1140000,
                'last_order_at' => now()->subDay(),
            ]
        );

        $order1 = Order::withoutGlobalScope(StoreScope::class)->firstOrCreate(
            ['store_id' => $store1->id, 'order_number' => 'ORD-DEMO-0001'],
            [
                'customer_id' => $customer1->id,
                'status' => Order::STATUS_PAID,
                'payment_status' => Order::PAYMENT_PAID,
                'subtotal' => 1250000,
                'discount_total' => 125000,
                'shipping_fee' => 15000,
                'grand_total' => 1140000,
                'shipping_address' => [
                    'recipient' => 'Dina Kusuma',
                    'phone' => '08111222333',
                    'address' => 'Jl. Kemang Raya No. 10',
                    'city' => 'Jakarta Selatan',
                    'postal_code' => '12730',
                ],
                'paid_at' => now()->subDay(),
            ]
        );

        if ($order1->wasRecentlyCreated) {
            OrderItem::withoutGlobalScope(StoreScope::class)->create([
                'store_id' => $store1->id,
                'order_id' => $order1->id,
                'product_id' => $prodKb->id,
                'product_variant_id' => $varLinear->id,
                'product_name' => $prodKb->name,
                'variant_name' => $varLinear->name,
                'sku' => $varLinear->sku,
                'unit_price' => 1125000,
                'discount_amount' => 125000,
                'quantity' => 1,
                'line_total' => 1125000,
            ]);

            Payment::withoutGlobalScope(StoreScope::class)->create([
                'store_id' => $store1->id,
                'order_id' => $order1->id,
                'gateway' => 'midtrans',
                'midtrans_order_id' => "STR-{$store1->id}-{$order1->order_number}-1",
                'payment_type' => 'qris',
                'transaction_status' => 'settlement',
                'gross_amount' => 1140000,
                'paid_at' => now()->subDay(),
            ]);

            InventoryMovement::withoutGlobalScope(StoreScope::class)->create([
                'store_id' => $store1->id,
                'product_variant_id' => $varLinear->id,
                'type' => InventoryMovement::TYPE_INITIAL,
                'quantity_change' => 24,
                'stock_before' => 0,
                'stock_after' => 24,
                'notes' => 'Seeded initial stock',
                'created_at' => now()->subDays(2),
            ]);
        }
    }
}
