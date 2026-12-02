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
            'subdomain' => ['nullable', 'string', 'alpha_dash', 'max:100', 'unique:stores,subdomain,'.$store->id],
            'custom_domain' => ['nullable', 'string', 'max:255', 'unique:stores,custom_domain,'.$store->id],
            'settings' => ['nullable', 'array'],
            'settings.flat_shipping_fee' => ['nullable', 'numeric', 'min:0'],
            'settings.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($validated['currency'])) {
            $validated['currency'] = strtoupper($validated['currency']);
        }

        if (isset($validated['settings'])) {
            $validated['settings'] = array_merge($store->settings ?? [], $validated['settings']);
        }

        $store->update($validated);

        $this->activityLogger->log('store.updated', $store->id, $request->user(), $store);

        return ApiResponse::success($store->fresh(), 'Store settings updated.');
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

        return ApiResponse::success([
            'kpis' => [
                'revenue' => $paidRevenue,
                'total_orders' => $totalOrders,
                'pending_orders' => $pendingOrders,
                'active_products' => $activeProducts,
                'total_customers' => $totalCustomers,
                'low_stock_count' => $lowStockVariants->count(),
            ],
            'low_stock_variants' => $lowStockVariants,
            'recent_orders' => $recentOrders,
        ]);
    }
}
