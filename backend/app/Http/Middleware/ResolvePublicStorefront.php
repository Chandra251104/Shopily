<?php

namespace App\Http\Middleware;

use App\Models\Store;
use App\Support\ApiResponse;
use App\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolvePublicStorefront
{
    public function __construct(private readonly TenantContext $tenantContext) {}

    public function handle(Request $request, Closure $next): Response
    {
        $routeStore = $request->route('store');
        $store = $routeStore instanceof Store
            ? $routeStore
            : Store::query()->where('slug', (string) $routeStore)->first();

        if (! $store) {
            return ApiResponse::error('Store not found.', 404);
        }

        if (! $store->isActive()) {
            return ApiResponse::error(
                "Storefront is currently unavailable ({$store->status}).",
                403
            );
        }

        $this->tenantContext->setStore($store);
        $request->attributes->set('store', $store);

        return $next($request);
    }
}
