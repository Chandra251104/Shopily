<?php

use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\EnsureStoreOwner;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\RequireStorePermission;
use App\Http\Middleware\ResolvePublicStorefront;
use App\Http\Middleware\ResolveStoreAdminContext;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpFoundation\Request as SymfonyRequest;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prependToPriorityList(
            SubstituteBindings::class,
            ResolveStoreAdminContext::class
        );
        $middleware->prependToPriorityList(
            SubstituteBindings::class,
            ResolvePublicStorefront::class
        );

        $middleware->alias([
            'user.active' => EnsureUserIsActive::class,
            'platform.admin' => EnsurePlatformAdmin::class,
            'store.admin' => ResolveStoreAdminContext::class,
            'store.owner' => EnsureStoreOwner::class,
            'store.public' => ResolvePublicStorefront::class,
            'store.permission' => RequireStorePermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
