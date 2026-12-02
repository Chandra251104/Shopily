<?php

namespace App\Http\Middleware;

use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Models\StoreMember;
use App\Support\ApiResponse;
use App\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveStoreAdminContext
{
    public function __construct(private readonly TenantContext $tenantContext) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! $user->isActive()) {
            return ApiResponse::error('Unauthorized or inactive user account.', 403);
        }

        $routeStore = $request->route('store');
        $store = $routeStore instanceof Store
            ? $routeStore
            : Store::query()->where('slug', (string) $routeStore)->first();

        if (! $store) {
            return ApiResponse::error('Store not found.', 404);
        }

        if (! $store->isActive()) {
            return ApiResponse::error(
                "This store is currently {$store->status} and cannot be accessed.",
                403
            );
        }

        $member = StoreMember::withoutGlobalScope(StoreScope::class)
            ->where('store_id', $store->id)
            ->where('user_id', $user->id)
            ->first();

        if (! $member || ! $member->isActive()) {
            return ApiResponse::error('Forbidden. You do not have active access to this store.', 403);
        }

        $this->tenantContext->setStore($store);
        $request->attributes->set('store', $store);
        $request->attributes->set('store_member', $member);

        return $next($request);
    }
}
