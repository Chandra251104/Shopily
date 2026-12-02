<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\Store;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontController extends Controller
{
    public function stores(): JsonResponse
    {
        $stores = Store::query()
            ->where('status', Store::STATUS_ACTIVE)
            ->select(['id', 'name', 'slug', 'description', 'logo_path', 'currency'])
            ->withCount(['products' => fn ($q) => $q->where('status', Product::STATUS_ACTIVE)])
            ->latest()
            ->get();

        return ApiResponse::success($stores);
    }

    public function show(Store $store): JsonResponse
    {
        $categories = Category::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'parent_id']);

        return ApiResponse::success([
            'store' => $store->only([
                'id', 'name', 'slug', 'description', 'logo_path', 'banner_path', 'email', 'phone', 'address', 'currency', 'settings',
            ]),
            'categories' => $categories,
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        $query = Product::query()
            ->where('status', Product::STATUS_ACTIVE)
            ->with([
                'category:id,name,slug',
                'images',
                'variants' => fn ($q) => $q->where('is_active', true)->orderBy('price'),
            ]);

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%"));
        }

        if ($categorySlug = $request->query('category')) {
            $query->whereHas('category', fn ($cq) => $cq->where('slug', $categorySlug));
        }

        $sort = $request->query('sort', 'latest');
        if ($sort === 'price_asc') {
            $query->orderBy('base_price');
        } elseif ($sort === 'price_desc') {
            $query->orderByDesc('base_price');
        } else {
            $query->latest();
        }

        return ApiResponse::success($query->paginate(16));
    }

    public function productDetail(Store $store, string $productSlug): JsonResponse
    {
        $product = Product::query()
            ->where('status', Product::STATUS_ACTIVE)
            ->where('slug', $productSlug)
            ->with([
                'category:id,name,slug',
                'images',
                'variants' => fn ($q) => $q->where('is_active', true),
            ])
            ->first();

        if (! $product) {
            return ApiResponse::error('Product not found.', 404);
        }

        return ApiResponse::success($product);
    }
}
