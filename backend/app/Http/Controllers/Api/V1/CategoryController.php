<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Store;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function index(): JsonResponse
    {
        $categories = Category::query()
            ->withCount('products')
            ->orderBy('name')
            ->get();

        return ApiResponse::success($categories);
    }

    public function store(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'slug' => [
                'nullable',
                'string',
                'alpha_dash',
                'max:150',
                Rule::unique('categories', 'slug')->where('store_id', $store->id),
            ],
            'parent_id' => [
                'nullable',
                Rule::exists('categories', 'id')->where('store_id', $store->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $slug = $this->uniqueSlug($store->id, $validated['slug'] ?? $validated['name']);

        $category = Category::create([
            'store_id' => $store->id,
            'parent_id' => $validated['parent_id'] ?? null,
            'name' => $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $this->activityLogger->log('category.created', $store->id, $request->user(), $category);

        return ApiResponse::success($category, 'Category created.', 201);
    }

    public function update(Request $request, Store $store, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'slug' => [
                'sometimes',
                'string',
                'alpha_dash',
                'max:150',
                Rule::unique('categories', 'slug')->where('store_id', $store->id)->ignore($category->id),
            ],
            'parent_id' => [
                'nullable',
                Rule::exists('categories', 'id')->where('store_id', $store->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['parent_id']) && (int) $validated['parent_id'] === $category->id) {
            return ApiResponse::error('Category cannot be its own parent.', 422);
        }

        $category->update($validated);
        $this->activityLogger->log('category.updated', $store->id, $request->user(), $category);

        return ApiResponse::success($category->fresh(), 'Category updated.');
    }

    public function destroy(Request $request, Store $store, Category $category): JsonResponse
    {
        $category->delete();
        $this->activityLogger->log('category.deleted', $store->id, $request->user(), $category);

        return ApiResponse::success(null, 'Category deleted.');
    }

    private function uniqueSlug(int $storeId, string $source): string
    {
        $base = Str::slug($source) ?: 'category';
        $slug = $base;
        $i = 1;

        while (Category::query()->where('store_id', $storeId)->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
