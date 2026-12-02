<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Exceptions\PaymentInitializationException;
use App\Models\Order;
use App\Models\Store;
use App\Services\MidtransService;
use App\Services\OrderService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly MidtransService $midtransService,
    ) {}

    public function checkout(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_email' => ['required', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:32'],
            'session_token' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'shipping_address' => ['required', 'array'],
            'shipping_address.recipient' => ['required', 'string', 'max:255'],
            'shipping_address.phone' => ['required', 'string', 'max:32'],
            'shipping_address.address' => ['required', 'string', 'max:500'],
            'shipping_address.city' => ['required', 'string', 'max:120'],
            'shipping_address.postal_code' => ['required', 'string', 'max:20'],
            'items' => ['nullable', 'array', 'min:1'],
            'items.*.product_variant_id' => ['required_with:items', 'integer'],
            'items.*.quantity' => ['required_with:items', 'integer', 'min:1'],
        ]);

        $authUser = $request->user('sanctum');

        try {
            [$result, $payment] = DB::transaction(function () use ($store, $validated, $authUser) {
                $result = $this->orderService->createOrderFromCheckout($store, $validated, $authUser);

                if (! $this->midtransService->isConfigured()) {
                    throw new PaymentInitializationException('Payment is not configured.', 503);
                }

                try {
                    $payment = $this->midtransService->createSnapTransaction($result['order'], $result['payment']);
                } catch (Throwable $exception) {
                    throw new PaymentInitializationException('Midtrans Snap transaction creation failed.', previous: $exception);
                }

                return [$result, $payment];
            });
        } catch (PaymentInitializationException $exception) {
            $message = $exception->httpStatus === 503
                ? 'Checkout is unavailable because payment is not configured. No order was placed and reserved stock was restored.'
                : 'Checkout could not initialize payment. No order was placed and reserved stock was restored. Please try again.';

            return ApiResponse::error(
                $message,
                $exception->httpStatus
            );
        }

        /** @var Order $order */
        $order = $result['order'];

        return ApiResponse::success([
            'order' => $order->fresh(['items', 'customer', 'latestPayment']),
            'order_access_token' => $result['order_access_token'],
            'payment' => [
                'midtrans_order_id' => $payment->midtrans_order_id,
                'snap_token' => $payment->snap_token,
                'snap_redirect_url' => $payment->snap_redirect_url,
                'transaction_status' => $payment->transaction_status,
                'gross_amount' => $payment->gross_amount,
            ],
        ], 'Order placed.', 201);
    }

    public function orderStatus(Request $request, Store $store, string $orderNumber): JsonResponse
    {
        $order = Order::query()
            ->with(['items', 'customer', 'latestPayment'])
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        if (! $this->canAccessOrder($request, $order)) {
            return ApiResponse::error('Order access denied. Use the private link from checkout or sign in to your customer account.', 403);
        }

        return ApiResponse::success($order);
    }

    public function verifyPayment(Request $request, Store $store, string $orderNumber): JsonResponse
    {
        $order = Order::query()
            ->with(['customer', 'latestPayment'])
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order || ! $order->latestPayment) {
            return ApiResponse::error('Order or payment record not found.', 404);
        }

        if (! $this->canAccessOrder($request, $order)) {
            return ApiResponse::error('Order access denied. Use the private link from checkout or sign in to your customer account.', 403);
        }

        if (! $this->midtransService->isConfigured()) {
            return ApiResponse::error('Midtrans Sandbox server key is not configured on backend.', 503);
        }

        $payment = $this->midtransService->verifyWithMidtransApi($order->latestPayment);

        return ApiResponse::success([
            'order' => $order->fresh(['items', 'latestPayment']),
            'payment' => $payment,
        ], 'Payment status verified from Midtrans.');
    }

    public function revokeOrderAccessToken(Request $request, Store $store, string $orderNumber): JsonResponse
    {
        $order = Order::query()
            ->with('customer')
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        if ($order->customer?->user_id !== $request->user('sanctum')?->id) {
            return ApiResponse::error('Only the linked customer account can revoke this order access token.', 403);
        }

        if ($order->order_access_token_revoked_at === null) {
            $order->forceFill(['order_access_token_revoked_at' => now()])->save();
        }

        return ApiResponse::success([
            'order_number' => $order->order_number,
            'token_revoked_at' => $order->fresh()->order_access_token_revoked_at,
        ], 'Order access token revoked.');
    }

    public function customerOrders(Request $request, Store $store): JsonResponse
    {
        $user = $request->user();

        $orders = Order::query()
            ->with(['items', 'latestPayment'])
            ->whereHas('customer', fn ($q) => $q->where('user_id', $user->id))
            ->latest()
            ->paginate(15);

        return ApiResponse::success($orders);
    }

    private function canAccessOrder(Request $request, Order $order): bool
    {
        $user = $request->user('sanctum');
        if ($user && $order->customer?->user_id === $user->id) {
            return true;
        }

        $providedToken = (string) $request->header('X-Order-Access-Token', '');
        $storedHash = (string) $order->order_access_token_hash;

        return $providedToken !== ''
            && $storedHash !== ''
            && $order->order_access_token_revoked_at === null
            && $order->order_access_token_expires_at !== null
            && $order->order_access_token_expires_at->isFuture()
            && hash_equals($storedHash, hash('sha256', $providedToken));
    }
}
