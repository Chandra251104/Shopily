<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\Customer;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private readonly InventoryService $inventoryService,
        private readonly ActivityLogger $activityLogger,
    ) {}

    /**
     * Create an order atomically with server-side pricing, pessimistic stock locks, and payment record.
     *
     * @return array{order: Order, payment: Payment}
     *
     * @throws ValidationException
     */
    public function createOrderFromCheckout(Store $store, array $data, ?User $authUser = null): array
    {
        return DB::transaction(function () use ($store, $data, $authUser) {
            $shipping = $data['shipping_address'];
            $customerEmail = strtolower(trim((string) $data['customer_email']));

            $customer = Customer::withoutGlobalScope(StoreScope::class)
                ->where('store_id', $store->id)
                ->where('email', $customerEmail)
                ->first();

            if ($customer?->user_id !== null && $customer->user_id !== $authUser?->id) {
                throw ValidationException::withMessages([
                    'customer_email' => ['This checkout email belongs to another customer account. Sign in with that account or use another email.'],
                ]);
            }

            $canAssociateCustomer = $authUser !== null
                && $authUser->email_verified_at !== null
                && strtolower(trim($authUser->email)) === $customerEmail;

            if (! $customer) {
                $customer = Customer::create([
                    'store_id' => $store->id,
                    'user_id' => $canAssociateCustomer ? $authUser->id : null,
                    'name' => $data['customer_name'],
                    'email' => $customerEmail,
                    'phone' => $data['customer_phone'] ?? ($shipping['phone'] ?? null),
                    'default_address' => $shipping,
                ]);
            } else {
                $customer->update([
                    'name' => $data['customer_name'],
                    'phone' => $data['customer_phone'] ?? $customer->phone,
                    'default_address' => $shipping,
                    'user_id' => $customer->user_id ?? ($canAssociateCustomer ? $authUser->id : null),
                ]);
            }

            $requestedItems = $data['items'] ?? [];
            $cart = null;

            if ($requestedItems === []) {
                $sessionToken = $data['session_token'] ?? null;
                $cart = Cart::withoutGlobalScope(StoreScope::class)
                    ->with('items')
                    ->where('store_id', $store->id)
                    ->when($authUser, fn ($q) => $q->where('user_id', $authUser->id))
                    ->when(! $authUser && $sessionToken, fn ($q) => $q->where('session_token', $sessionToken))
                    ->first();

                if ($cart && $cart->items->isNotEmpty()) {
                    $requestedItems = $cart->items->map(fn ($item) => [
                        'product_variant_id' => $item->product_variant_id,
                        'quantity' => $item->quantity,
                    ])->all();
                }
            }

            if ($requestedItems === []) {
                throw ValidationException::withMessages([
                    'items' => ['Checkout requires at least one item.'],
                ]);
            }

            $subtotal = 0.0;
            $discountTotal = 0.0;
            $preparedLines = [];

            foreach ($requestedItems as $line) {
                $variantId = (int) $line['product_variant_id'];
                $qty = (int) $line['quantity'];

                if ($qty < 1) {
                    throw ValidationException::withMessages([
                        'items' => ['Item quantity must be at least 1.'],
                    ]);
                }

                /** @var ProductVariant|null $variant */
                $variant = ProductVariant::withoutGlobalScope(StoreScope::class)
                    ->with(['product' => fn ($q) => $q->withoutGlobalScope(StoreScope::class)])
                    ->where('store_id', $store->id)
                    ->where('id', $variantId)
                    ->lockForUpdate()
                    ->first();

                if (! $variant || ! $variant->is_active || ! $variant->product || $variant->product->status !== Product::STATUS_ACTIVE) {
                    throw ValidationException::withMessages([
                        'items' => ["Selected product variant #{$variantId} is unavailable in this store."],
                    ]);
                }

                if ($variant->stock < $qty) {
                    throw ValidationException::withMessages([
                        'stock' => ["Insufficient stock for {$variant->product->name} ({$variant->name}). Available: {$variant->stock}."],
                    ]);
                }

                $rawPrice = (float) $variant->price;
                $pricing = $variant->product->resolvePricing($rawPrice);
                $lineRawTotal = round($rawPrice * $qty, 2);
                $lineDiscount = round($pricing['discount_amount'] * $qty, 2);
                $lineTotal = round($pricing['unit_price'] * $qty, 2);

                $subtotal += $lineRawTotal;
                $discountTotal += $lineDiscount;

                $preparedLines[] = [
                    'variant' => $variant,
                    'product' => $variant->product,
                    'quantity' => $qty,
                    'unit_price' => $pricing['unit_price'],
                    'discount_amount' => $pricing['discount_amount'],
                    'line_total' => $lineTotal,
                ];
            }

            $shippingFee = (float) ($store->settings['flat_shipping_fee'] ?? 15000);
            $grandTotal = round(max(0.0, ($subtotal - $discountTotal) + $shippingFee), 2);
            $orderNumber = 'SHP-'.now()->format('Ymd').'-'.strtoupper(Str::random(6));

            $orderAccessToken = Str::random(64);

            $order = Order::create([
                'store_id' => $store->id,
                'customer_id' => $customer->id,
                'order_number' => $orderNumber,
                'status' => Order::STATUS_PENDING_PAYMENT,
                'payment_status' => Order::PAYMENT_UNPAID,
                'subtotal' => round($subtotal, 2),
                'discount_total' => round($discountTotal, 2),
                'shipping_fee' => round($shippingFee, 2),
                'grand_total' => $grandTotal,
                'shipping_address' => $shipping,
                'notes' => $data['notes'] ?? null,
                'order_access_token_hash' => hash('sha256', $orderAccessToken),
                'order_access_token_expires_at' => now()->addDays(30),
            ]);

            foreach ($preparedLines as $line) {
                /** @var ProductVariant $variant */
                $variant = $line['variant'];
                /** @var Product $product */
                $product = $line['product'];

                OrderItem::create([
                    'store_id' => $store->id,
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                    'product_name' => $product->name,
                    'variant_name' => $variant->name,
                    'sku' => $variant->sku,
                    'unit_price' => $line['unit_price'],
                    'discount_amount' => $line['discount_amount'],
                    'quantity' => $line['quantity'],
                    'line_total' => $line['line_total'],
                ]);

                $this->inventoryService->adjustStock(
                    storeId: $store->id,
                    variantId: $variant->id,
                    quantityChange: -$line['quantity'],
                    type: InventoryMovement::TYPE_SALE,
                    actor: $authUser,
                    referenceType: Order::class,
                    referenceId: $order->id,
                    notes: "Stock reserved for order {$order->order_number}"
                );
            }

            $payment = Payment::create([
                'store_id' => $store->id,
                'order_id' => $order->id,
                'gateway' => 'midtrans',
                'midtrans_order_id' => "STR-{$store->id}-{$order->order_number}-1",
                'transaction_status' => 'pending',
                'gross_amount' => $grandTotal,
                'expires_at' => now()->addHours(24),
            ]);

            if ($cart) {
                $cart->items()->delete();
            }

            $this->activityLogger->log(
                action: 'order.created',
                storeId: $store->id,
                user: $authUser,
                subject: $order,
                metadata: [
                    'order_number' => $order->order_number,
                    'grand_total' => $order->grand_total,
                ],
                actorRole: 'customer'
            );

            return [
                'order' => $order->load(['items', 'customer', 'latestPayment']),
                'payment' => $payment,
                'order_access_token' => $orderAccessToken,
            ];
        });
    }

    /**
     * Transition order status and restore inventory when cancelled.
     *
     * @throws ValidationException
     */
    public function updateOrderStatus(Order $order, string $targetStatus, ?User $actor = null): Order
    {
        $allowedTransitions = [
            Order::STATUS_PENDING_PAYMENT => [Order::STATUS_CANCELLED],
            Order::STATUS_PAID => [Order::STATUS_PROCESSING, Order::STATUS_CANCELLED],
            Order::STATUS_PROCESSING => [Order::STATUS_SHIPPED, Order::STATUS_CANCELLED],
            Order::STATUS_SHIPPED => [Order::STATUS_COMPLETED],
        ];

        $current = $order->status;
        if (! isset($allowedTransitions[$current]) || ! in_array($targetStatus, $allowedTransitions[$current], true)) {
            throw ValidationException::withMessages([
                'status' => ["Cannot transition order from {$current} to {$targetStatus}."],
            ]);
        }

        return DB::transaction(function () use ($order, $targetStatus, $actor) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::withoutGlobalScope(StoreScope::class)
                ->with('items')
                ->where('id', $order->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedOrder->status = $targetStatus;

            if ($targetStatus === Order::STATUS_CANCELLED && $lockedOrder->cancelled_at === null) {
                $lockedOrder->cancelled_at = now();

                foreach ($lockedOrder->items as $item) {
                    $this->inventoryService->adjustStock(
                        storeId: $lockedOrder->store_id,
                        variantId: $item->product_variant_id,
                        quantityChange: (int) $item->quantity,
                        type: InventoryMovement::TYPE_CANCELLATION,
                        actor: $actor,
                        referenceType: Order::class,
                        referenceId: $lockedOrder->id,
                        notes: "Restored on order cancellation ({$lockedOrder->order_number})"
                    );
                }
            }

            $lockedOrder->save();

            $this->activityLogger->log(
                action: "order.status.{$targetStatus}",
                storeId: $lockedOrder->store_id,
                user: $actor,
                subject: $lockedOrder,
                metadata: ['order_number' => $lockedOrder->order_number],
                actorRole: 'store_member'
            );

            return $lockedOrder->fresh(['items', 'customer', 'latestPayment']);
        });
    }
}
