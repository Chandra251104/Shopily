<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Models\StoreMember;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use App\Support\StorePermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'store_name' => ['nullable', 'string', 'min:2', 'max:255'],
            'store_slug' => ['nullable', 'string', 'alpha_dash', 'min:2', 'max:100', 'unique:stores,slug'],
        ]);

        $result = DB::transaction(function () use ($validated) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => strtolower($validated['email']),
                'phone' => $validated['phone'] ?? null,
                'password' => $validated['password'],
                'status' => User::STATUS_ACTIVE,
                'is_platform_admin' => false,
            ]);

            $store = null;
            if (! empty($validated['store_name'])) {
                $store = $this->provisionStore($user, [
                    'name' => $validated['store_name'],
                    'slug' => $validated['store_slug'] ?? null,
                    'email' => $user->email,
                    'phone' => $user->phone,
                ]);
            }

            $token = $user->createToken('auth-token')->plainTextToken;

            return ['user' => $user, 'store' => $store, 'token' => $token];
        });

        $user = $result['user'];
        $this->activityLogger->log('user.registered', $result['store']?->id, $user, $user);

        return ApiResponse::success([
            'token' => $result['token'],
            'user' => $this->serializeUser($user),
            'created_store' => $result['store'],
        ], 'Registration successful.', 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', strtolower($validated['email']))->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return ApiResponse::error('Invalid credentials.', 401);
        }

        if (! $user->isActive()) {
            return ApiResponse::error(
                "Your account is currently {$user->status}. Please contact platform support.",
                403
            );
        }

        $token = $user->createToken('auth-token')->plainTextToken;
        $this->activityLogger->log('user.logged_in', null, $user, $user);

        return ApiResponse::success([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ], 'Login successful.');
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->currentAccessToken()?->delete();

        return ApiResponse::success(null, 'Logged out.');
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success([
            'user' => $this->serializeUser($request->user()),
            'available_permissions' => StorePermissions::all(),
        ]);
    }

    public function createStore(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'slug' => ['nullable', 'string', 'alpha_dash', 'min:2', 'max:100', Rule::unique('stores', 'slug')],
            'description' => ['nullable', 'string', 'max:2000'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'address' => ['nullable', 'string', 'max:1000'],
            'currency' => ['nullable', 'string', 'size:3'],
        ]);

        $store = DB::transaction(fn () => $this->provisionStore($user, $validated));

        $this->activityLogger->log('store.created', $store->id, $user, $store, ['slug' => $store->slug], 'owner');

        return ApiResponse::success($store->fresh(), 'Store created and activated.', 201);
    }

    private function provisionStore(User $owner, array $data): Store
    {
        $baseSlug = Str::slug($data['slug'] ?? $data['name']);
        if ($baseSlug === '') {
            $baseSlug = 'store';
        }

        $slug = $baseSlug;
        $counter = 1;
        while (Store::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        $store = Store::create([
            'owner_id' => $owner->id,
            'name' => $data['name'],
            'slug' => $slug,
            'description' => $data['description'] ?? null,
            'email' => $data['email'] ?? $owner->email,
            'phone' => $data['phone'] ?? $owner->phone,
            'address' => $data['address'] ?? null,
            'currency' => strtoupper($data['currency'] ?? 'IDR'),
            'status' => Store::STATUS_ACTIVE,
            'settings' => [
                'flat_shipping_fee' => 15000,
                'low_stock_threshold' => 5,
            ],
        ]);

        StoreMember::withoutGlobalScope(StoreScope::class)->create([
            'store_id' => $store->id,
            'user_id' => $owner->id,
            'role' => StoreMember::ROLE_OWNER,
            'permissions' => StorePermissions::all(),
            'status' => StoreMember::STATUS_ACTIVE,
        ]);

        return $store;
    }

    private function serializeUser(User $user): array
    {
        $memberships = StoreMember::withoutGlobalScope(StoreScope::class)
            ->with('store:id,name,slug,status,currency,logo_path,plan')
            ->where('user_id', $user->id)
            ->get()
            ->map(fn (StoreMember $m) => [
                'id' => $m->id,
                'store_id' => $m->store_id,
                'role' => $m->role,
                'permissions' => $m->role === StoreMember::ROLE_OWNER ? StorePermissions::all() : ($m->permissions ?? []),
                'status' => $m->status,
                'store' => $m->store,
            ]);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'is_platform_admin' => (bool) $user->is_platform_admin,
            'status' => $user->status,
            'store_memberships' => $memberships,
        ];
    }
}
