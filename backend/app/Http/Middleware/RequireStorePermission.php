<?php

namespace App\Http\Middleware;

use App\Models\StoreMember;
use App\Support\ApiResponse;
use App\Support\StorePermissions;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireStorePermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        /** @var StoreMember|null $member */
        $member = $request->attributes->get('store_member');

        if (! $member || ! StorePermissions::allows($member, $permission)) {
            return ApiResponse::error("Forbidden. Missing permission: {$permission}.", 403);
        }

        return $next($request);
    }
}
