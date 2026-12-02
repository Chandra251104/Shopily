<?php

namespace App\Http\Middleware;

use App\Models\StoreMember;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStoreOwner
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var StoreMember|null $member */
        $member = $request->attributes->get('store_member');

        if (! $member || ! $member->isOwner()) {
            return ApiResponse::error('Forbidden. Store owner privileges required.', 403);
        }

        return $next($request);
    }
}
