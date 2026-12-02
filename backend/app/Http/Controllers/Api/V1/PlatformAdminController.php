<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PlatformSetting;
use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PlatformAdminController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function dashboard(): JsonResponse
    {
        $totalStores = Store::query()->count();
        $activeStores = Store::query()->where('status', Store::STATUS_ACTIVE)->count();
        $suspendedStores = Store::query()->where('status', Store::STATUS_SUSPENDED)->count();
        $deactivatedStores = Store::query()->where('status', Store::STATUS_DEACTIVATED)->count();

        $totalUsers = User::query()->count();
        $activeUsers = User::query()->where('status', User::STATUS_ACTIVE)->count();

        $paidOrdersQuery = Order::withoutGlobalScope(StoreScope::class)
            ->where('payment_status', Order::PAYMENT_PAID);

        $totalGmv = (float) (clone $paidOrdersQuery)->sum('grand_total');
        $totalPaidOrders = (clone $paidOrdersQuery)->count();
        $totalOrders = Order::withoutGlobalScope(StoreScope::class)->count();

        $recentStores = Store::query()
            ->with('owner:id,name,email,status')
            ->latest()
            ->limit(6)
            ->get();

        $recentTransactions = Payment::withoutGlobalScope(StoreScope::class)
            ->with(['store:id,name,slug', 'order:id,order_number,status,payment_status'])
            ->latest()
            ->limit(10)
            ->get();

        return ApiResponse::success([
            'kpis' => [
                'total_stores' => $totalStores,
                'active_stores' => $activeStores,
                'suspended_stores' => $suspendedStores,
                'deactivated_stores' => $deactivatedStores,
                'total_users' => $totalUsers,
                'active_users' => $activeUsers,
                'total_orders' => $totalOrders,
                'paid_orders' => $totalPaidOrders,
                'total_gmv' => $totalGmv,
            ],
            'recent_stores' => $recentStores,
            'recent_transactions' => $recentTransactions,
        ]);
    }

    public function stores(Request $request): JsonResponse
    {
        $query = Store::query()
            ->with('owner:id,name,email,status')
            ->withCount(['products', 'orders']);

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('slug', 'like', "%{$search}%"));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return ApiResponse::success($query->latest()->paginate(20));
    }

    public function updateStoreStatus(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in([
                Store::STATUS_ACTIVE,
                Store::STATUS_SUSPENDED,
                Store::STATUS_DEACTIVATED,
            ])],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $previousStatus = $store->status;
        $store->status = $validated['status'];
        $store->save();

        $this->activityLogger->log(
            action: "platform.store.status.{$validated['status']}",
            storeId: $store->id,
            user: $request->user(),
            subject: $store,
            metadata: [
                'previous_status' => $previousStatus,
                'new_status' => $validated['status'],
                'reason' => $validated['reason'] ?? null,
            ]
        );

        return ApiResponse::success($store->fresh('owner:id,name,email,status'), 'Store status updated.');
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::query()->withCount('ownedStores');

        if ($search = $request->query('q')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%"));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return ApiResponse::success($query->latest()->paginate(20));
    }

    public function updateUserStatus(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return ApiResponse::error('You cannot change your own account status.', 422);
        }

        $validated = $request->validate([
            'status' => ['required', Rule::in([
                User::STATUS_ACTIVE,
                User::STATUS_SUSPENDED,
                User::STATUS_DEACTIVATED,
            ])],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $previousStatus = $user->status;
        $user->status = $validated['status'];
        $user->save();

        if ($validated['status'] !== User::STATUS_ACTIVE) {
            $user->tokens()->delete();
        }

        $this->activityLogger->log(
            action: "platform.user.status.{$validated['status']}",
            storeId: null,
            user: $request->user(),
            subject: $user,
            metadata: [
                'target_user_id' => $user->id,
                'previous_status' => $previousStatus,
                'new_status' => $validated['status'],
                'reason' => $validated['reason'] ?? null,
            ]
        );

        return ApiResponse::success($user->fresh(), 'User account status updated.');
    }

    public function transactions(Request $request): JsonResponse
    {
        $query = Payment::withoutGlobalScope(StoreScope::class)
            ->with(['store:id,name,slug', 'order:id,order_number,status,payment_status']);

        if ($storeId = $request->query('store_id')) {
            $query->where('store_id', (int) $storeId);
        }

        if ($status = $request->query('status')) {
            $query->where('transaction_status', $status);
        }

        if ($search = $request->query('q')) {
            $query->where('midtrans_order_id', 'like', "%{$search}%");
        }

        return ApiResponse::success($query->latest()->paginate(20));
    }

    public function activityLogs(Request $request): JsonResponse
    {
        $query = ActivityLog::query()->with(['store:id,name,slug', 'user:id,name,email']);

        if ($storeId = $request->query('store_id')) {
            $query->where('store_id', (int) $storeId);
        }

        if ($action = $request->query('action')) {
            $query->where('action', 'like', "%{$action}%");
        }

        return ApiResponse::success($query->latest('created_at')->paginate(30));
    }

    public function settings(): JsonResponse
    {
        return ApiResponse::success(PlatformSetting::query()->orderBy('key')->get());
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.key' => ['required', 'string', 'max:120'],
            'settings.*.value' => ['nullable'],
            'settings.*.description' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = [];
        foreach ($validated['settings'] as $item) {
            $updated[] = PlatformSetting::updateOrCreate(
                ['key' => $item['key']],
                [
                    'value' => $item['value'],
                    'description' => $item['description'] ?? null,
                    'updated_by' => $request->user()->id,
                ]
            );
        }

        $this->activityLogger->log('platform.settings.updated', null, $request->user());

        return ApiResponse::success($updated, 'Platform settings saved.');
    }
}
