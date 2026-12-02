<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CartController extends Controller
{
    public function show(Request $request, Store $store): JsonResponse
    {
        $cart = $this->resolveCart($request, $store, false);

        if (! $cart) {
            return ApiResponse::success([
                'session_token' => $request->header('X-Cart-Token') ?? Str::uuid()->toString(),
                'items' => [],
                'subtotal' => 0,
            ]);
        }

        return ApiResponse::success($this->serializeCart($cart));
    }

    public function addItem(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'product_variant_id' => ['required', 'integer'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('id', $validated['product_variant_id'])
            ->where('is_active', true)
            ->first();

        if (! $variant || ! $variant->product || $variant->product->status !== Product::STATUS_ACTIVE) {
            return ApiResponse::error('Product variant is unavailable in this store.', 404);
        }

        $cart = $this->resolveCart($request, $store, true);

        $item = CartItem::query()
            ->where('cart_id', $cart->id)
            ->where('product_variant_id', $variant->id)
            ->first();

        $newQty = ($item?->quantity ?? 0) + (int) $validated['quantity'];
        if ($newQty > $variant->stock) {
            return ApiResponse::error("Only {$variant->stock} units available in stock.", 422);
        }

        if ($item) {
            $item->update(['quantity' => $newQty]);
        } else {
            CartItem::create([
                'store_id' => $store->id,
                'cart_id' => $cart->id,
                'product_variant_id' => $variant->id,
                'quantity' => $newQty,
            ]);
        }

        return ApiResponse::success($this->serializeCart($cart->fresh()), 'Added to cart.', 201);
    }

    public function updateItem(Request $request, Store $store, CartItem $item): JsonResponse
    {
        $cart = $this->resolveCart($request, $store, false);
        if (! $cart || $item->cart_id !== $cart->id) {
            return ApiResponse::error('Cart item not found.', 404);
        }

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $item->load('variant');
        if ($item->variant && $validated['quantity'] > $item->variant->stock) {
            return ApiResponse::error("Only {$item->variant->stock} units available in stock.", 422);
        }

        $item->update(['quantity' => $validated['quantity']]);

        return ApiResponse::success($this->serializeCart($cart->fresh()), 'Cart updated.');
    }

    public function removeItem(Request $request, Store $store, CartItem $item): JsonResponse
    {
        $cart = $this->resolveCart($request, $store, false);
        if (! $cart || $item->cart_id !== $cart->id) {
            return ApiResponse::error('Cart item not found.', 404);
        }

        $item->delete();

        return ApiResponse::success($this->serializeCart($cart->fresh()), 'Item removed from cart.');
    }

    private function resolveCart(Request $request, Store $store, bool $createIfMissing): ?Cart
    {
        $user = $request->user('sanctum');
        $sessionToken = $request->header('X-Cart-Token') ?? $request->input('session_token');

        $query = Cart::query()->where('store_id', $store->id);

        if ($user) {
            $cart = (clone $query)->where('user_id', $user->id)->first();
        } elseif ($sessionToken) {
            $cart = (clone $query)->where('session_token', $sessionToken)->first();
        } else {
            $cart = null;
        }

        if (! $cart && $createIfMissing) {
            $cart = Cart::create([
                'store_id' => $store->id,
                'user_id' => $user?->id,
                'session_token' => $sessionToken ?: Str::uuid()->toString(),
            ]);
        }

        return $cart;
    }

    private function serializeCart(Cart $cart): array
    {
        $cart->load(['items.variant.product.images']);

        $subtotal = 0.0;
        $items = $cart->items->map(function (CartItem $item) use (&$subtotal) {
            $variant = $item->variant;
            $product = $variant?->product;
            $pricing = $product ? $product->resolvePricing((float) $variant->price) : ['unit_price' => 0, 'discount_amount' => 0];
            $lineTotal = round($pricing['unit_price'] * $item->quantity, 2);
            $subtotal += $lineTotal;

            return [
                'id' => $item->id,
                'product_variant_id' => $item->product_variant_id,
                'quantity' => $item->quantity,
                'unit_price' => $pricing['unit_price'],
                'line_total' => $lineTotal,
                'variant' => $variant,
                'product' => $product,
            ];
        });

        return [
            'id' => $cart->id,
            'session_token' => $cart->session_token,
            'items' => $items,
            'subtotal' => round($subtotal, 2),
        ];
    }
}
