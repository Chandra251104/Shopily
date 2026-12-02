<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Store;
use App\Services\MidtransService;
use App\Services\OrderService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
        $result = $this->orderService->createOrderFromCheckout($store, $validated, $authUser);

        /** @var Order $order */
        $order = $result['order'];
        $payment = $result['payment'];
        $paymentError = null;

        if ($this->midtransService->isConfigured()) {
            try {
                $payment = $this->midtransService->createSnapTransaction($order, $payment);
            } catch (Throwable $e) {
                $paymentError = 'Unable to initialize Midtrans Snap transaction: '.$e->getMessage();
            }
        } else {
            $paymentError = 'Midtrans Sandbox server key is not configured on backend.';
        }

        return ApiResponse::success([
            'order' => $order->fresh(['items', 'customer', 'latestPayment']),
            'payment' => [
                'midtrans_order_id' => $payment->midtrans_order_id,
                'snap_token' => $payment->snap_token,
                'snap_redirect_url' => $payment->snap_redirect_url,
                'transaction_status' => $payment->transaction_status,
                'gross_amount' => $payment->gross_amount,
                'gateway_warning' => $paymentError,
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

        $authUser = $request->user('sanctum');
        $email = strtolower((string) $request->query('email', ''));

        $ownsViaUser = $authUser && $order->customer && $order->customer->user_id === $authUser->id;
        $ownsViaEmail = $email !== '' && $order->customer && strtolower($order->customer->email) === $email;

        if (! $ownsViaUser && ! $ownsViaEmail) {
            return ApiResponse::error('Provide matching customer email or sign in to view order details.', 403);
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

        if (! $this->midtransService->isConfigured()) {
            return ApiResponse::error('Midtrans Sandbox server key is not configured on backend.', 503);
        }

        $payment = $this->midtransService->verifyWithMidtransApi($order->latestPayment);

        return ApiResponse::success([
            'order' => $order->fresh(['items', 'latestPayment']),
            'payment' => $payment,
        ], 'Payment status verified from Midtrans.');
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
}
