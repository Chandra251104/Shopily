<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Store;
use App\Services\OrderService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orderService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Order::query()
            ->with(['customer:id,name,email,phone', 'latestPayment']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($paymentStatus = $request->query('payment_status')) {
            $query->where('payment_status', $paymentStatus);
        }

        if ($search = $request->query('q')) {
            $query->where('order_number', 'like', "%{$search}%");
        }

        return ApiResponse::success($query->latest()->paginate(20));
    }

    public function show(Store $store, Order $order): JsonResponse
    {
        return ApiResponse::success(
            $order->load(['customer', 'items', 'payments.events'])
        );
    }

    public function updateStatus(Request $request, Store $store, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in([
                Order::STATUS_PROCESSING,
                Order::STATUS_SHIPPED,
                Order::STATUS_COMPLETED,
                Order::STATUS_CANCELLED,
            ])],
        ]);

        $updated = $this->orderService->updateOrderStatus($order, $validated['status'], $request->user());

        return ApiResponse::success($updated, 'Order status updated.');
    }
}
