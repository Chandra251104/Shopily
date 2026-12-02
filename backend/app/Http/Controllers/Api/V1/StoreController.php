<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Models\StoreMember;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use App\Support\StorePermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StoreController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function show(Request $request, Store $store): JsonResponse
    {
        /** @var StoreMember $member */
        $member = $request->attributes->get('store_member');

        return ApiResponse::success([
            'store' => $store,
            'membership' => [
                'role' => $member->role,
                'permissions' => $member->role === StoreMember::ROLE_OWNER
                    ? StorePermissions::all()
                    : ($member->permissions ?? []),
            ],
        ]);
    }

    public function update(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'address' => ['nullable', 'string', 'max:1000'],
            'currency' => ['sometimes', 'string', 'size:3'],
            'plan' => ['sometimes', 'string', Rule::in(array_keys(Store::PLAN_LIMITS))],
            'subdomain' => ['nullable', 'string', 'alpha_dash', 'max:100', 'unique:stores,subdomain,'.$store->id],
            'custom_domain' => ['nullable', 'string', 'max:255', 'unique:stores,custom_domain,'.$store->id],
            'settings' => ['nullable', 'array'],
            'settings.flat_shipping_fee' => ['nullable', 'numeric', 'min:0'],
            'settings.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($validated['currency'])) {
            $validated['currency'] = strtoupper($validated['currency']);
        }

        $updatedStore = DB::transaction(function () use ($request, $store, $validated) {
            $lockedStore = Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();

            if (isset($validated['plan']) && $validated['plan'] !== $lockedStore->plan) {
                /** @var StoreMember $member */
                $member = $request->attributes->get('store_member');
                if ($member->role !== StoreMember::ROLE_OWNER) {
                    abort(response()->json([
                        'success' => false,
                        'message' => 'Only the store owner can change the subscription plan.',
                    ], 403));
                }

                $newLimits = Store::PLAN_LIMITS[$validated['plan']];
                $productCount = $lockedStore->products()->count();
                $staffCount = $lockedStore->members()->where('role', StoreMember::ROLE_STAFF)->count();
                if ($productCount > $newLimits['products'] || $staffCount > $newLimits['staff']) {
                    abort(response()->json([
                        'success' => false,
                        'message' => 'This plan has lower product or staff limits than your current usage. Reduce usage before changing plans.',
                    ], 422));
                }
            }

            if (isset($validated['settings'])) {
                $validated['settings'] = array_merge($lockedStore->settings ?? [], $validated['settings']);
            }

            $lockedStore->update($validated);

            return $lockedStore->fresh();
        });

        $this->activityLogger->log('store.updated', $store->id, $request->user(), $updatedStore);

        return ApiResponse::success($updatedStore, 'Store settings updated.');
    }

    public function dashboard(Request $request, Store $store): JsonResponse
    {
        /** @var StoreMember $member */
        $member = $request->attributes->get('store_member');
        $isOwner = $member->role === StoreMember::ROLE_OWNER;
        $can = fn (string $permission): bool => $isOwner || in_array($permission, $member->permissions ?? [], true);

        $canViewAnalytics = $can(StorePermissions::ANALYTICS_VIEW);
        $canManageOrders = $can(StorePermissions::ORDERS_MANAGE);
        $canManageProducts = $can(StorePermissions::PRODUCTS_MANAGE);
        $canViewCustomers = $can(StorePermissions::CUSTOMERS_VIEW);
        $canManageInventory = $can(StorePermissions::INVENTORY_MANAGE);

        $paidRevenue = $canViewAnalytics
            ? (float) Order::query()->where('payment_status', Order::PAYMENT_PAID)->sum('grand_total')
            : 0.0;
        $totalOrders = $canViewAnalytics ? Order::query()->count() : 0;
        $pendingOrders = $canManageOrders
            ? Order::query()->whereIn('status', [Order::STATUS_PENDING_PAYMENT, Order::STATUS_PAID, Order::STATUS_PROCESSING])->count()
            : 0;
        $activeProducts = $canManageProducts
            ? Product::query()->where('status', Product::STATUS_ACTIVE)->count()
            : 0;
        $totalCustomers = $canViewCustomers ? Customer::query()->count() : 0;

        $lowStockVariants = $canManageInventory
            ? ProductVariant::query()
                ->with('product:id,name,slug')
                ->whereColumn('stock', '<=', 'low_stock_threshold')
                ->orderBy('stock')
                ->limit(10)
                ->get()
            : collect();

        $recentOrders = $canManageOrders
            ? Order::query()->with('customer:id,name,email')->latest()->limit(8)->get()
            : collect();

        $productCount = $store->products()->count();
        $staffCount = $store->members()->where('role', StoreMember::ROLE_STAFF)->count();
        $productLimit = $store->productLimit();
        $staffLimit = $store->staffLimit();

        return ApiResponse::success([
            'kpis' => [
                'revenue' => $paidRevenue,
                'total_orders' => $totalOrders,
                'pending_orders' => $pendingOrders,
                'active_products' => $activeProducts,
                'total_customers' => $totalCustomers,
                'low_stock_count' => $lowStockVariants->count(),
            ],
            'subscription' => [
                'plan' => $store->plan,
                'product_limit' => $productLimit,
                'product_count' => $productCount,
                'product_remaining' => max(0, $productLimit - $productCount),
                'staff_limit' => $staffLimit,
                'staff_count' => $staffCount,
                'staff_remaining' => max(0, $staffLimit - $staffCount),
            ],
            'low_stock_variants' => $lowStockVariants,
            'recent_orders' => $recentOrders,
        ]);
    }
}
