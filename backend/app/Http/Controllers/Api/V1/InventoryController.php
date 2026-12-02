<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\InventoryMovement;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Services\InventoryService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InventoryController extends Controller
{
    public function __construct(private readonly InventoryService $inventoryService) {}

    public function index(Request $request): JsonResponse
    {
        $query = ProductVariant::query()
            ->with('product:id,name,slug,status');

        if ($request->boolean('low_stock_only')) {
            $query->whereColumn('stock', '<=', 'low_stock_threshold');
        }

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('sku', 'like', "%{$search}%")
                ->orWhereHas('product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")));
        }

        return ApiResponse::success($query->orderBy('stock')->paginate(25));
    }

    public function adjust(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'product_variant_id' => [
                'required',
                'integer',
                Rule::exists('product_variants', 'id')->where('store_id', $store->id),
            ],
            'quantity_change' => ['required', 'integer', 'not_in:0'],
            'type' => ['sometimes', Rule::in([InventoryMovement::TYPE_RESTOCK, InventoryMovement::TYPE_ADJUSTMENT, InventoryMovement::TYPE_RETURN])],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $movement = $this->inventoryService->adjustStock(
            storeId: $store->id,
            variantId: (int) $validated['product_variant_id'],
            quantityChange: (int) $validated['quantity_change'],
            type: $validated['type'] ?? InventoryMovement::TYPE_ADJUSTMENT,
            actor: $request->user(),
            notes: $validated['notes'] ?? null
        );

        return ApiResponse::success(
            $movement->load('variant.product:id,name,slug'),
            'Inventory adjusted successfully.',
            201
        );
    }

    public function movements(Request $request): JsonResponse
    {
        $query = InventoryMovement::query()
            ->with(['variant.product:id,name', 'user:id,name,email']);

        if ($variantId = $request->query('product_variant_id')) {
            $query->where('product_variant_id', (int) $variantId);
        }

        return ApiResponse::success($query->latest('created_at')->paginate(30));
    }
}
