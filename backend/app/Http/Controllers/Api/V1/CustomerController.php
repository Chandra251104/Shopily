<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Customer;
use App\Models\Store;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Customer::query()->withCount('orders');

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%"));
        }

        return ApiResponse::success($query->latest('last_order_at')->paginate(20));
    }

    public function show(Store $store, Customer $customer): JsonResponse
    {
        $customer->load(['orders' => fn ($q) => $q->with(['items', 'latestPayment'])->latest()]);

        $activity = ActivityLog::query()
            ->where('store_id', $store->id)
            ->when($customer->user_id, fn ($q) => $q->where('user_id', $customer->user_id))
            ->latest('created_at')
            ->limit(20)
            ->get();

        return ApiResponse::success([
            'customer' => $customer,
            'activity_logs' => $activity,
        ]);
    }
}
