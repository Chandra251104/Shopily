<?php

namespace App\Services;

use App\Models\InventoryMovement;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    /**
     * Atomically adjust stock for a variant while preventing negative inventory.
     *
     * @throws ValidationException
     */
    public function adjustStock(
        int $storeId,
        int $variantId,
        int $quantityChange,
        string $type,
        ?User $actor = null,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $notes = null
    ): InventoryMovement {
        return DB::transaction(function () use (
            $storeId,
            $variantId,
            $quantityChange,
            $type,
            $actor,
            $referenceType,
            $referenceId,
            $notes
        ) {
            /** @var ProductVariant|null $variant */
            $variant = ProductVariant::query()
                ->where('store_id', $storeId)
                ->where('id', $variantId)
                ->lockForUpdate()
                ->first();

            if (! $variant) {
                throw ValidationException::withMessages([
                    'variant_id' => ['Product variant does not belong to this store.'],
                ]);
            }

            $stockBefore = (int) $variant->stock;
            $stockAfter = $stockBefore + $quantityChange;

            if ($stockAfter < 0) {
                throw ValidationException::withMessages([
                    'stock' => [
                        "Insufficient stock for SKU {$variant->sku}. Available: {$stockBefore}, requested change: {$quantityChange}.",
                    ],
                ]);
            }

            $variant->stock = $stockAfter;
            $variant->save();

            return InventoryMovement::create([
                'store_id' => $storeId,
                'product_variant_id' => $variant->id,
                'user_id' => $actor?->id,
                'type' => $type,
                'quantity_change' => $quantityChange,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'notes' => $notes,
                'created_at' => now(),
            ]);
        });
    }
}
