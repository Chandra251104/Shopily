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
use App\Models\ProductImage;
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
        if (app()->environment('production')) {
            $this->command?->warn('Skipping Shopily demo accounts and sample data because APP_ENV=production.');

            return;
        }

        // 1. Platform Super Admin
        $admin = User::updateOrCreate(
            ['email' => 'admin@shopily.local'],
            [
                'name' => 'Shopily Super Admin',
                'password' => 'Password123!',
                'is_platform_admin' => true,
                'status' => User::STATUS_ACTIVE,
            ]
        );

        PlatformSetting::updateOrCreate(
            ['key' => 'platform_name'],
            ['value' => 'Shopily Commerce Cloud', 'description' => 'Global SaaS brand name', 'updated_by' => $admin->id]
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

        $owner3 = User::updateOrCreate(
            ['email' => 'owner@karsaskin.local'],
            ['name' => 'Maya Putri', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        User::updateOrCreate(
            ['email' => 'customer@shopily.local'],
            ['name' => 'Dina Kusuma', 'password' => 'Password123!', 'status' => User::STATUS_ACTIVE]
        );

        $store1 = Store::updateOrCreate(
            ['slug' => 'technova'],
            [
                'owner_id' => $owner1->id,
                'name' => 'Loka Pagi',
                'description' => 'Kemeja, tas, dan sepatu untuk dipakai sehari-hari. Dikurasi di Bandung.',
                'email' => 'hello@technova.local',
                'phone' => '081234567890',
                'address' => 'Jl. Sudirman No. 45, Jakarta Selatan',
                'currency' => 'IDR',
                'plan' => Store::PLAN_STARTER,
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
                'description' => 'Kopi bubuk pilihan dari kebun kecil di Aceh dan Jawa Barat.',
                'email' => 'order@kopinusantara.local',
                'phone' => '081987654321',
                'address' => 'Jl. Dago No. 18, Bandung',
                'currency' => 'IDR',
                'plan' => Store::PLAN_STARTER,
                'status' => Store::STATUS_ACTIVE,
                'settings' => ['flat_shipping_fee' => 12000, 'low_stock_threshold' => 5],
            ]
        );

        StoreMember::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store2->id, 'user_id' => $owner2->id],
            ['role' => StoreMember::ROLE_OWNER, 'permissions' => StorePermissions::all(), 'status' => StoreMember::STATUS_ACTIVE]
        );

        $store3 = Store::updateOrCreate(
            ['slug' => 'karsa-skin'],
            [
                'owner_id' => $owner3->id,
                'name' => 'Karsa Skin',
                'description' => 'Perawatan kulit harian dengan bahan yang mudah dipahami.',
                'email' => 'halo@karsaskin.local',
                'phone' => '081355512345',
                'address' => 'Jl. Ciumbuleuit, Bandung',
                'currency' => 'IDR',
                'plan' => Store::PLAN_STARTER,
                'status' => Store::STATUS_ACTIVE,
                'settings' => ['flat_shipping_fee' => 12000, 'low_stock_threshold' => 5],
            ]
        );

        StoreMember::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store3->id, 'user_id' => $owner3->id],
            ['role' => StoreMember::ROLE_OWNER, 'permissions' => StorePermissions::all(), 'status' => StoreMember::STATUS_ACTIVE]
        );

        // 3. Seed a small, representative catalog for local Indonesian stores.
        $catApparel = $this->upsertCategory($store1, 'pakaian-aksesori', 'Pakaian & Aksesori', 'keyboards');
        $shirt = $this->upsertProduct($store1, $catApparel, 'kemeja-linen-nara', 'nova75-pro-keyboard', [
            'name' => 'Kemeja Linen Nara',
            'description' => 'Kemeja linen potongan santai. Tersedia ukuran S dan M.',
            'base_price' => 289000,
            'discount_type' => Product::DISCOUNT_NONE,
            'discount_value' => 0,
            'has_variants' => true,
        ]);
        $varLinear = $this->upsertVariant($store1, $shirt, 'LP-KLN-S', 'TN-N75-LIN', [
            'name' => 'Navy / S', 'options' => ['warna' => 'Navy', 'ukuran' => 'S'], 'price' => 289000, 'stock' => 24, 'low_stock_threshold' => 5,
        ]);
        $varTactile = $this->upsertVariant($store1, $shirt, 'LP-KLN-M', 'TN-N75-TAC', [
            'name' => 'Navy / M', 'options' => ['warna' => 'Navy', 'ukuran' => 'M'], 'price' => 289000, 'stock' => 4, 'low_stock_threshold' => 5,
        ]);
        $this->upsertImage($store1, $shirt, 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=1200&q=80', 'Kemeja linen warna netral');

        $bag = $this->upsertProduct($store1, $catApparel, 'tas-bahu-lurik', null, [
            'name' => 'Tas Bahu Quilted Hitam', 'description' => 'Tas bahu bermotif quilt dengan tali rantai untuk membawa barang harian.',
            'base_price' => 175000, 'discount_type' => Product::DISCOUNT_NONE, 'discount_value' => 0, 'has_variants' => false,
        ]);
        $this->upsertVariant($store1, $bag, 'LP-TBL-01', null, [
            'name' => 'Hitam', 'options' => ['warna' => 'Hitam'], 'price' => 175000, 'stock' => 18, 'low_stock_threshold' => 5,
        ]);
        $this->upsertImage($store1, $bag, 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1200&q=80', 'Tas bahu hitam bermotif quilt');

        $shoes = $this->upsertProduct($store1, $catApparel, 'sepatu-santai-rona', null, [
            'name' => 'Sepatu Lari Merah', 'description' => 'Sepatu lari ringan dengan sol empuk. Tersedia ukuran 38–42.',
            'base_price' => 329000, 'discount_type' => Product::DISCOUNT_NONE, 'discount_value' => 0, 'has_variants' => true,
        ]);
        $this->upsertVariant($store1, $shoes, 'LP-SSR-39', null, [
            'name' => 'Merah / 39', 'options' => ['warna' => 'Merah', 'ukuran' => '39'], 'price' => 329000, 'stock' => 12, 'low_stock_threshold' => 4,
        ]);
        $this->upsertImage($store1, $shoes, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80', 'Sepatu lari warna merah');

        $catCoffee = $this->upsertCategory($store2, 'kopi-bubuk', 'Kopi Bubuk', 'single-origin');
        $coffee = $this->upsertProduct($store2, $catCoffee, 'kopi-bubuk-gayo-200g', 'aceh-gayo-natural-250g', [
            'name' => 'Kopi Bubuk Gayo 200g', 'description' => 'Kopi arabika Aceh Gayo, digiling untuk seduh tubruk dan V60.',
            'base_price' => 78000, 'discount_type' => Product::DISCOUNT_NONE, 'discount_value' => 0, 'has_variants' => false,
        ]);
        $this->upsertVariant($store2, $coffee, 'KN-GBG-200', 'KN-GAYO-250', [
            'name' => 'Bubuk / 200g', 'options' => ['bentuk' => 'Bubuk', 'berat' => '200g'], 'price' => 78000, 'stock' => 40, 'low_stock_threshold' => 8,
        ]);
        $this->upsertImage($store2, $coffee, 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1200&q=80', 'Kopi dan biji kopi untuk seduhan');

        $catSkincare = $this->upsertCategory($store3, 'perawatan-wajah', 'Perawatan Wajah');
        $serum = $this->upsertProduct($store3, $catSkincare, 'serum-niacinamide-20ml', null, [
            'name' => 'Serum Niacinamide 10% 20ml', 'description' => 'Serum wajah untuk rutinitas malam. Gunakan setelah membersihkan wajah.',
            'base_price' => 89000, 'discount_type' => Product::DISCOUNT_NONE, 'discount_value' => 0, 'has_variants' => false,
        ]);
        $this->upsertVariant($store3, $serum, 'KS-SN-20', null, [
            'name' => 'Botol 20ml', 'options' => ['isi' => '20ml'], 'price' => 89000, 'stock' => 25, 'low_stock_threshold' => 5,
        ]);
        $this->upsertImage($store3, $serum, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1200&q=80', 'Produk perawatan kulit dalam kemasan botol');

        // 5. Sample Paid Order for Analytics Showcase on Store 1
        $customer1 = Customer::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'email' => 'dina@example.com'],
            [
                'name' => 'Dina Kusuma',
                'phone' => '08111222333',
                'total_orders' => 1,
                'total_spent' => 304000,
                'last_order_at' => now()->subDay(),
            ]
        );

        $order1 = Order::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'order_number' => 'ORD-DEMO-0001'],
            [
                'customer_id' => $customer1->id,
                'status' => Order::STATUS_PAID,
                'payment_status' => Order::PAYMENT_PAID,
                'subtotal' => 289000,
                'discount_total' => 0,
                'shipping_fee' => 15000,
                'grand_total' => 304000,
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

        OrderItem::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'order_id' => $order1->id],
            [
                'product_id' => $shirt->id,
                'product_variant_id' => $varLinear->id,
                'product_name' => $shirt->name,
                'variant_name' => $varLinear->name,
                'sku' => $varLinear->sku,
                'unit_price' => 289000,
                'discount_amount' => 0,
                'quantity' => 1,
                'line_total' => 289000,
            ]
        );

        Payment::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'order_id' => $order1->id],
            [
                'gateway' => 'midtrans',
                'midtrans_order_id' => "STR-{$store1->id}-{$order1->order_number}-1",
                'payment_type' => 'qris',
                'transaction_status' => 'settlement',
                'gross_amount' => 304000,
                'paid_at' => now()->subDay(),
            ]
        );

        InventoryMovement::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store1->id, 'product_variant_id' => $varLinear->id, 'type' => InventoryMovement::TYPE_INITIAL],
            [
                'type' => InventoryMovement::TYPE_INITIAL,
                'quantity_change' => 24,
                'stock_before' => 24,
                'stock_after' => $varLinear->stock,
                'notes' => 'Stok awal kemeja linen Nara',
                'created_at' => now()->subDays(2),
            ]
        );
    }

    private function upsertCategory(Store $store, string $slug, string $name, ?string $legacySlug = null): Category
    {
        $query = Category::withoutGlobalScope(StoreScope::class)->where('store_id', $store->id);
        $category = (clone $query)->where('slug', $slug)->first();
        if (! $category && $legacySlug) {
            $category = (clone $query)->where('slug', $legacySlug)->first();
        }
        $category ??= new Category(['store_id' => $store->id]);
        $category->fill(['store_id' => $store->id, 'slug' => $slug, 'name' => $name, 'is_active' => true]);
        $category->save();

        return $category;
    }

    private function upsertProduct(Store $store, Category $category, string $slug, ?string $legacySlug, array $attributes): Product
    {
        $query = Product::withoutGlobalScope(StoreScope::class)->where('store_id', $store->id);
        $product = (clone $query)->where('slug', $slug)->first();
        if (! $product && $legacySlug) {
            $product = (clone $query)->where('slug', $legacySlug)->first();
        }
        $product ??= new Product(['store_id' => $store->id]);
        $product->fill($attributes + [
            'store_id' => $store->id,
            'category_id' => $category->id,
            'slug' => $slug,
            'status' => Product::STATUS_ACTIVE,
        ]);
        $product->save();

        return $product;
    }

    private function upsertVariant(Store $store, Product $product, string $sku, ?string $legacySku, array $attributes): ProductVariant
    {
        $query = ProductVariant::withoutGlobalScope(StoreScope::class)->where('store_id', $store->id);
        $variant = (clone $query)->where('sku', $sku)->first();
        if (! $variant && $legacySku) {
            $variant = (clone $query)->where('sku', $legacySku)->first();
        }
        $variant ??= new ProductVariant(['store_id' => $store->id]);
        $variant->fill($attributes + [
            'store_id' => $store->id,
            'product_id' => $product->id,
            'sku' => $sku,
            'is_active' => true,
        ]);
        $variant->save();

        return $variant;
    }

    private function upsertImage(Store $store, Product $product, string $path, string $altText): void
    {
        ProductImage::withoutGlobalScope(StoreScope::class)->updateOrCreate(
            ['store_id' => $store->id, 'product_id' => $product->id, 'sort_order' => 0],
            ['path' => $path, 'alt_text' => $altText, 'is_primary' => true]
        );
    }
}
