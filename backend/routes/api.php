<?php

use App\Http\Controllers\Api\V1\AnalyticsController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CartController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\CheckoutController;
use App\Http\Controllers\Api\V1\CustomerController;
use App\Http\Controllers\Api\V1\InventoryController;
use App\Http\Controllers\Api\V1\MidtransWebhookController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\PlatformAdminController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\StoreController;
use App\Http\Controllers\Api\V1\StorefrontController;
use App\Http\Controllers\Api\V1\StoreStaffController;
use App\Support\StorePermissions;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Health check
    Route::get('/health', fn () => response()->json([
        'success' => true,
        'message' => 'Shopily API is healthy.',
        'data' => ['version' => 'v1'],
    ]));

    // Authentication
    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth-login');

        Route::middleware(['auth:sanctum', 'user.active'])->group(function (): void {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/stores', [AuthController::class, 'createStore']);
        });
    });

    // Platform Super Admin
    Route::prefix('platform')
        ->middleware(['auth:sanctum', 'user.active', 'platform.admin'])
        ->group(function (): void {
            Route::get('/dashboard', [PlatformAdminController::class, 'dashboard']);
            Route::get('/stores', [PlatformAdminController::class, 'stores']);
            Route::patch('/stores/{store}/status', [PlatformAdminController::class, 'updateStoreStatus']);
            Route::get('/users', [PlatformAdminController::class, 'users']);
            Route::patch('/users/{user}/status', [PlatformAdminController::class, 'updateUserStatus']);
            Route::get('/transactions', [PlatformAdminController::class, 'transactions']);
            Route::get('/activity-logs', [PlatformAdminController::class, 'activityLogs']);
            Route::get('/settings', [PlatformAdminController::class, 'settings']);
            Route::put('/settings', [PlatformAdminController::class, 'updateSettings']);
        });

    // Tenant Store Admin
    Route::prefix('stores/{store}')
        ->middleware(['auth:sanctum', 'user.active', 'store.admin'])
        ->group(function (): void {
            Route::get('/', [StoreController::class, 'show']);
            Route::get('/dashboard', [StoreController::class, 'dashboard']);

            Route::put('/', [StoreController::class, 'update'])
                ->middleware('store.permission:'.StorePermissions::STORE_SETTINGS);

            // Staff management (Owner only)
            Route::middleware('store.owner')->group(function (): void {
                Route::get('/staff', [StoreStaffController::class, 'index']);
                Route::post('/staff', [StoreStaffController::class, 'store']);
                Route::patch('/staff/{member}', [StoreStaffController::class, 'update']);
                Route::delete('/staff/{member}', [StoreStaffController::class, 'destroy']);
            });

            // Categories
            Route::get('/categories', [CategoryController::class, 'index']);
            Route::middleware('store.permission:'.StorePermissions::CATEGORIES_MANAGE)->group(function (): void {
                Route::post('/categories', [CategoryController::class, 'store']);
                Route::put('/categories/{category}', [CategoryController::class, 'update']);
                Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
            });

            // Products
            Route::middleware('store.permission:'.StorePermissions::PRODUCTS_MANAGE)->group(function (): void {
                Route::get('/products', [ProductController::class, 'index']);
                Route::get('/products/{product}', [ProductController::class, 'show']);
            });
            Route::middleware('store.permission:'.StorePermissions::PRODUCTS_MANAGE)->group(function (): void {
                Route::post('/products', [ProductController::class, 'store']);
                Route::put('/products/{product}', [ProductController::class, 'update']);
                Route::delete('/products/{product}', [ProductController::class, 'destroy']);
                Route::post('/products/{product}/images', [ProductController::class, 'uploadImage']);
                Route::delete('/products/{product}/images/{image}', [ProductController::class, 'deleteImage']);
            });

            // Inventory
            Route::middleware('store.permission:'.StorePermissions::INVENTORY_MANAGE)->group(function (): void {
                Route::get('/inventory', [InventoryController::class, 'index']);
                Route::post('/inventory/adjust', [InventoryController::class, 'adjust']);
                Route::get('/inventory/movements', [InventoryController::class, 'movements']);
            });

            // Customers
            Route::middleware('store.permission:'.StorePermissions::CUSTOMERS_VIEW)->group(function (): void {
                Route::get('/customers', [CustomerController::class, 'index']);
                Route::get('/customers/{customer}', [CustomerController::class, 'show']);
            });

            // Orders
            Route::middleware('store.permission:'.StorePermissions::ORDERS_MANAGE)->group(function (): void {
                Route::get('/orders', [OrderController::class, 'index']);
                Route::get('/orders/{order}', [OrderController::class, 'show']);
                Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
            });

            // Analytics & Reports
            Route::prefix('analytics')
                ->middleware('store.permission:'.StorePermissions::ANALYTICS_VIEW)
                ->group(function (): void {
                    Route::get('/overview', [AnalyticsController::class, 'overview']);
                    Route::get('/sales-chart', [AnalyticsController::class, 'salesChart']);
                    Route::get('/top-products', [AnalyticsController::class, 'topProducts']);
                    Route::get('/customers', [AnalyticsController::class, 'customers']);
                    Route::get('/transactions', [AnalyticsController::class, 'transactions']);
                });
        });

    // Public Storefront Directory & Path-based Tenant Storefronts
    Route::get('/storefront', [StorefrontController::class, 'stores']);

    Route::prefix('storefront/{store}')
        ->middleware('store.public')
        ->group(function (): void {
            Route::get('/', [StorefrontController::class, 'show']);
            Route::get('/products', [StorefrontController::class, 'products']);
            Route::get('/products/{productSlug}', [StorefrontController::class, 'productDetail']);

            Route::get('/cart', [CartController::class, 'show']);
            Route::post('/cart/items', [CartController::class, 'addItem']);
            Route::patch('/cart/items/{item}', [CartController::class, 'updateItem']);
            Route::delete('/cart/items/{item}', [CartController::class, 'removeItem']);

            Route::post('/checkout', [CheckoutController::class, 'checkout']);
            Route::get('/orders/{orderNumber}', [CheckoutController::class, 'orderStatus'])->middleware('throttle:10,1');
            Route::post('/orders/{orderNumber}/verify-payment', [CheckoutController::class, 'verifyPayment'])->middleware('throttle:10,1');
            Route::post('/orders/{orderNumber}/revoke-access-token', [CheckoutController::class, 'revokeOrderAccessToken'])
                ->middleware(['auth:sanctum', 'user.active', 'throttle:10,1']);

            Route::get('/my-orders', [CheckoutController::class, 'customerOrders'])
                ->middleware(['auth:sanctum', 'user.active']);
        });

    // Midtrans Sandbox Webhook (Server-to-Server, SHA-512 verified)
    Route::post('/webhooks/midtrans', [MidtransWebhookController::class, 'handle']);
});
