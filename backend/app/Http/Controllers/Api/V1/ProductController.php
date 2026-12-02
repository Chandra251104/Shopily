<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->with(['category:id,name,slug', 'variants', 'images']);

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhereHas('variants', fn ($vq) => $vq->where('sku', 'like', "%{$search}%")));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($categoryId = $request->query('category_id')) {
            $query->where('category_id', (int) $categoryId);
        }

        return ApiResponse::success($query->latest()->paginate(20));
    }

    public function store(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'alpha_dash',
                'max:255',
                Rule::unique('products', 'slug')->where('store_id', $store->id),
            ],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')->where('store_id', $store->id),
            ],
            'description' => ['nullable', 'string'],
            'status' => ['sometimes', Rule::in([Product::STATUS_DRAFT, Product::STATUS_ACTIVE, Product::STATUS_ARCHIVED])],
            'base_price' => ['required', 'numeric', 'min:0'],
            'discount_type' => ['sometimes', Rule::in([Product::DISCOUNT_NONE, Product::DISCOUNT_PERCENTAGE, Product::DISCOUNT_FIXED])],
            'discount_value' => ['sometimes', 'numeric', 'min:0'],
            'sku' => ['nullable', 'string', 'max:100'],
            'stock' => ['nullable', 'integer', 'min:0'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0'],
            'variants' => ['nullable', 'array', 'min:1'],
            'variants.*.name' => ['required_with:variants', 'string', 'max:150'],
            'variants.*.sku' => [
                'required_with:variants',
                'string',
                'max:100',
                'distinct',
                Rule::unique('product_variants', 'sku')->where('store_id', $store->id),
            ],
            'variants.*.price' => ['required_with:variants', 'numeric', 'min:0'],
            'variants.*.compare_at_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.stock' => ['required_with:variants', 'integer', 'min:0'],
            'variants.*.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
            'variants.*.options' => ['nullable', 'array'],
        ]);

        if (empty($validated['variants']) && ! empty($validated['sku'])) {
            $request->validate([
                'sku' => [Rule::unique('product_variants', 'sku')->where('store_id', $store->id)],
            ]);
        }

        $product = DB::transaction(function () use ($request, $store, $validated) {
            $lockedStore = Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();

            if ($lockedStore->products()->count() >= $lockedStore->productLimit()) {
                abort(response()->json([
                    'success' => false,
                    'message' => ucfirst($lockedStore->plan).' plan allows up to '.$lockedStore->productLimit().' products. Upgrade your plan to add more.',
                ], 422));
            }

            $slug = $this->uniqueSlug($lockedStore->id, $validated['slug'] ?? $validated['name']);
            $hasVariants = ! empty($validated['variants']) && count($validated['variants']) > 1;

            $product = Product::create([
                'store_id' => $lockedStore->id,
                'category_id' => $validated['category_id'] ?? null,
                'name' => $validated['name'],
                'slug' => $slug,
                'description' => $validated['description'] ?? null,
                'status' => $validated['status'] ?? Product::STATUS_ACTIVE,
                'base_price' => $validated['base_price'],
                'discount_type' => $validated['discount_type'] ?? Product::DISCOUNT_NONE,
                'discount_value' => $validated['discount_value'] ?? 0,
                'has_variants' => $hasVariants,
            ]);

            $variantsInput = $validated['variants'] ?? [[
                'name' => 'Default',
                'sku' => $validated['sku'] ?? strtoupper(Str::slug($product->name, '')).'-'.strtoupper(Str::random(4)),
                'price' => $validated['base_price'],
                'stock' => (int) ($validated['stock'] ?? 0),
                'low_stock_threshold' => (int) ($validated['low_stock_threshold'] ?? ($lockedStore->settings['low_stock_threshold'] ?? 5)),
                'options' => null,
            ]];

            foreach ($variantsInput as $vData) {
                $stock = (int) ($vData['stock'] ?? 0);
                $variant = ProductVariant::create([
                    'store_id' => $lockedStore->id,
                    'product_id' => $product->id,
                    'name' => $vData['name'],
                    'sku' => $vData['sku'],
                    'options' => $vData['options'] ?? null,
                    'price' => $vData['price'],
                    'compare_at_price' => $vData['compare_at_price'] ?? null,
                    'stock' => $stock,
                    'low_stock_threshold' => (int) ($vData['low_stock_threshold'] ?? 5),
                    'is_active' => true,
                ]);

                if ($stock > 0) {
                    InventoryMovement::create([
                        'store_id' => $lockedStore->id,
                        'product_variant_id' => $variant->id,
                        'user_id' => $request->user()->id,
                        'type' => InventoryMovement::TYPE_INITIAL,
                        'quantity_change' => $stock,
                        'stock_before' => 0,
                        'stock_after' => $stock,
                        'notes' => 'Initial product stock',
                        'created_at' => now(),
                    ]);
                }
            }

            return $product->load(['category', 'variants', 'images']);
        });

        $this->activityLogger->log('product.created', $store->id, $request->user(), $product);

        return ApiResponse::success($product, 'Product created.', 201);
    }

    public function show(Store $store, Product $product): JsonResponse
    {
        return ApiResponse::success($product->load(['category', 'variants', 'images']));
    }

    public function update(Request $request, Store $store, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'category_id' => [
                'nullable',
                Rule::exists('categories', 'id')->where('store_id', $store->id),
            ],
            'description' => ['nullable', 'string'],
            'status' => ['sometimes', Rule::in([Product::STATUS_DRAFT, Product::STATUS_ACTIVE, Product::STATUS_ARCHIVED])],
            'base_price' => ['sometimes', 'numeric', 'min:0'],
            'discount_type' => ['sometimes', Rule::in([Product::DISCOUNT_NONE, Product::DISCOUNT_PERCENTAGE, Product::DISCOUNT_FIXED])],
            'discount_value' => ['sometimes', 'numeric', 'min:0'],
            'variants' => ['sometimes', 'array', 'min:1'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.name' => ['required_with:variants', 'string', 'max:150'],
            'variants.*.sku' => ['required_with:variants', 'string', 'max:100', 'distinct'],
            'variants.*.price' => ['required_with:variants', 'numeric', 'min:0'],
            'variants.*.compare_at_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
            'variants.*.is_active' => ['sometimes', 'boolean'],
            'variants.*.options' => ['nullable', 'array'],
        ]);

        DB::transaction(function () use ($store, $product, $validated): void {
            $productFields = collect($validated)->except('variants')->all();
            if (isset($validated['variants'])) {
                $productFields['has_variants'] = count($validated['variants']) > 1;
            }
            $product->update($productFields);

            if (isset($validated['variants'])) {
                foreach ($validated['variants'] as $vData) {
                    if (! empty($vData['id'])) {
                        $variant = ProductVariant::query()
                            ->where('product_id', $product->id)
                            ->where('id', $vData['id'])
                            ->firstOrFail();

                        $skuExists = ProductVariant::query()
                            ->where('store_id', $store->id)
                            ->where('sku', $vData['sku'])
                            ->where('id', '!=', $variant->id)
                            ->exists();

                        if ($skuExists) {
                            abort(response()->json([
                                'success' => false,
                                'message' => "SKU {$vData['sku']} is already used in this store.",
                            ], 422));
                        }

                        $variant->update([
                            'name' => $vData['name'],
                            'sku' => $vData['sku'],
                            'price' => $vData['price'],
                            'compare_at_price' => $vData['compare_at_price'] ?? null,
                            'low_stock_threshold' => (int) ($vData['low_stock_threshold'] ?? $variant->low_stock_threshold),
                            'is_active' => $vData['is_active'] ?? $variant->is_active,
                            'options' => $vData['options'] ?? $variant->options,
                        ]);
                    } else {
                        $skuExists = ProductVariant::query()
                            ->where('store_id', $store->id)
                            ->where('sku', $vData['sku'])
                            ->exists();

                        if ($skuExists) {
                            abort(response()->json([
                                'success' => false,
                                'message' => "SKU {$vData['sku']} is already used in this store.",
                            ], 422));
                        }

                        ProductVariant::create([
                            'store_id' => $store->id,
                            'product_id' => $product->id,
                            'name' => $vData['name'],
                            'sku' => $vData['sku'],
                            'price' => $vData['price'],
                            'compare_at_price' => $vData['compare_at_price'] ?? null,
                            'stock' => 0,
                            'low_stock_threshold' => (int) ($vData['low_stock_threshold'] ?? 5),
                            'is_active' => $vData['is_active'] ?? true,
                            'options' => $vData['options'] ?? null,
                        ]);
                    }
                }
            }
        });

        $this->activityLogger->log('product.updated', $store->id, $request->user(), $product);

        return ApiResponse::success($product->fresh(['category', 'variants', 'images']), 'Product updated.');
    }

    public function destroy(Request $request, Store $store, Product $product): JsonResponse
    {
        $product->delete();
        $this->activityLogger->log('product.deleted', $store->id, $request->user(), $product);

        return ApiResponse::success(null, 'Product deleted.');
    }

    public function uploadImage(Request $request, Store $store, Product $product): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'max:5120'],
            'alt_text' => ['nullable', 'string', 'max:255'],
            'is_primary' => ['sometimes', 'boolean'],
        ]);

        if ($product->images()->count() >= 8) {
            throw ValidationException::withMessages([
                'image' => 'A product may have no more than 8 images.',
            ]);
        }

        $path = $request->file('image')->store("stores/{$store->id}/products/{$product->id}", 'public');
        $isPrimary = $request->boolean('is_primary') || $product->images()->count() === 0;

        if ($isPrimary) {
            $product->images()->update(['is_primary' => false]);
        }

        $image = ProductImage::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'path' => $path,
            'alt_text' => $request->input('alt_text', $product->name),
            'sort_order' => $product->images()->count(),
            'is_primary' => $isPrimary,
        ]);

        return ApiResponse::success($image, 'Image uploaded.', 201);
    }

    public function deleteImage(Store $store, Product $product, ProductImage $image): JsonResponse
    {
        if ($image->product_id !== $product->id) {
            return ApiResponse::error('Image does not belong to this product.', 404);
        }

        if (! str_starts_with($image->path, 'http')) {
            Storage::disk('public')->delete($image->path);
        }

        $image->delete();

        return ApiResponse::success(null, 'Image deleted.');
    }

    private function uniqueSlug(int $storeId, string $source): string
    {
        $base = Str::slug($source) ?: 'product';
        $slug = $base;
        $i = 1;

        while (Product::withTrashed()->where('store_id', $storeId)->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
