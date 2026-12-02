<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Store;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AnalyticsController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        [$from, $to] = $this->resolveDateRange($request);

        $ordersQuery = Order::query()->whereBetween('created_at', [$from, $to]);
        $paidOrdersQuery = (clone $ordersQuery)->where('payment_status', Order::PAYMENT_PAID);

        $totalRevenue = (float) (clone $paidOrdersQuery)->sum('grand_total');
        $paidOrdersCount = (clone $paidOrdersQuery)->count();
        $totalOrdersCount = (clone $ordersQuery)->count();
        $cancelledCount = (clone $ordersQuery)->where('status', Order::STATUS_CANCELLED)->count();
        $totalUnitsSold = (int) OrderItem::query()
            ->whereHas('order', fn ($q) => $q->whereBetween('created_at', [$from, $to])
                ->where('payment_status', Order::PAYMENT_PAID))
            ->sum('quantity');

        $averageOrderValue = $paidOrdersCount > 0 ? round($totalRevenue / $paidOrdersCount, 2) : 0.0;

        return ApiResponse::success([
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'total_revenue' => $totalRevenue,
            'total_sales_units' => $totalUnitsSold,
            'paid_orders' => $paidOrdersCount,
            'total_orders' => $totalOrdersCount,
            'cancelled_orders' => $cancelledCount,
            'average_order_value' => $averageOrderValue,
        ]);
    }

    public function salesChart(Request $request): JsonResponse
    {
        [$from, $to] = $this->resolveDateRange($request);
        $interval = $request->query('interval', 'day') === 'month' ? 'Y-m' : 'Y-m-d';

        $orders = Order::query()
            ->where('payment_status', Order::PAYMENT_PAID)
            ->whereBetween('created_at', [$from, $to])
            ->orderBy('created_at')
            ->get(['id', 'grand_total', 'created_at']);

        $grouped = $orders->groupBy(fn (Order $o) => $o->created_at->format($interval))
            ->map(fn ($bucket, $period) => [
                'period' => $period,
                'revenue' => round((float) $bucket->sum('grand_total'), 2),
                'orders' => $bucket->count(),
            ])
            ->values();

        return ApiResponse::success($grouped);
    }

    public function topProducts(Request $request, Store $store): JsonResponse
    {
        [$from, $to] = $this->resolveDateRange($request);

        $top = OrderItem::query()
            ->select([
                'product_id',
                'product_name',
                'sku',
                DB::raw('SUM(quantity) as units_sold'),
                DB::raw('SUM(line_total) as revenue'),
            ])
            ->where('store_id', $store->id)
            ->whereHas('order', fn ($q) => $q->where('payment_status', Order::PAYMENT_PAID)
                ->whereBetween('created_at', [$from, $to]))
            ->groupBy('product_id', 'product_name', 'sku')
            ->orderByDesc('revenue')
            ->limit(10)
            ->get();

        return ApiResponse::success($top);
    }

    public function customers(Request $request): JsonResponse
    {
        [$from, $to] = $this->resolveDateRange($request);

        $totalCustomers = Customer::query()->count();
        $newCustomers = Customer::query()->whereBetween('created_at', [$from, $to])->count();
        $repeatCustomers = Customer::query()->where('total_orders', '>', 1)->count();
        $topCustomers = Customer::query()
            ->orderByDesc('total_spent')
            ->limit(10)
            ->get(['id', 'name', 'email', 'total_orders', 'total_spent', 'last_order_at']);

        return ApiResponse::success([
            'total_customers' => $totalCustomers,
            'new_customers_in_range' => $newCustomers,
            'repeat_customers' => $repeatCustomers,
            'top_customers' => $topCustomers,
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        [$from, $to] = $this->resolveDateRange($request);

        $query = Payment::query()
            ->with('order:id,order_number,status,payment_status,customer_id', 'order.customer:id,name,email')
            ->whereBetween('created_at', [$from, $to]);

        if ($status = $request->query('status')) {
            $query->where('transaction_status', $status);
        }

        return ApiResponse::success($query->latest()->paginate(25));
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    private function resolveDateRange(Request $request): array
    {
        $validated = $request->validate([
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d'],
        ]);

        $from = isset($validated['from'])
            ? Carbon::createFromFormat('!Y-m-d', $validated['from'])
            : now()->subDays(30)->startOfDay();
        $to = isset($validated['to'])
            ? Carbon::createFromFormat('!Y-m-d', $validated['to'])
            : now()->startOfDay();

        if ($from->gt($to)) {
            throw ValidationException::withMessages([
                'to' => 'The to date must be on or after the from date.',
            ]);
        }

        if ($from->diffInDays($to) + 1 > 366) {
            throw ValidationException::withMessages([
                'to' => 'The requested date range may not exceed 366 days.',
            ]);
        }

        return [$from->startOfDay(), $to->endOfDay()];
    }
}
