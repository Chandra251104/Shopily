<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Models\StoreMember;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\ApiResponse;
use App\Support\StorePermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StoreStaffController extends Controller
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function index(): JsonResponse
    {
        $members = StoreMember::query()
            ->with('user:id,name,email,phone,status')
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->get();

        return ApiResponse::success([
            'members' => $members,
            'available_permissions' => StorePermissions::all(),
        ]);
    }

    public function store(Request $request, Store $store): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required_without:user_id', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'password' => [
                Rule::requiredIf(fn () => ! User::query()->where('email', strtolower((string) $request->input('email')))->exists()),
                'nullable',
                'string',
                'min:10',
            ],
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string', Rule::in(StorePermissions::all())],
        ]);

        $member = DB::transaction(function () use ($store, $validated) {
            $lockedStore = Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();

            $staffCount = $lockedStore->members()->where('role', StoreMember::ROLE_STAFF)->count();
            if ($staffCount >= $lockedStore->staffLimit()) {
                $staffLabel = $lockedStore->staffLimit() === 1 ? 'additional staff member' : 'additional staff members';
                abort(response()->json([
                    'success' => false,
                    'message' => ucfirst($lockedStore->plan).' plan allows up to '.$lockedStore->staffLimit().' '.$staffLabel.'. Upgrade your plan to add more.',
                ], 422));
            }

            $email = strtolower($validated['email']);
            $user = User::query()->where('email', $email)->first();

            if (! $user) {
                $user = User::create([
                    'name' => $validated['name'] ?? explode('@', $email)[0],
                    'email' => $email,
                    'password' => $validated['password'],
                    'status' => User::STATUS_ACTIVE,
                ]);
            }

            $existing = StoreMember::query()->where('user_id', $user->id)->first();
            if ($existing) {
                abort(response()->json([
                    'success' => false,
                    'message' => 'This user is already a member of the store.',
                ], 422));
            }

            return StoreMember::create([
                'store_id' => $lockedStore->id,
                'user_id' => $user->id,
                'role' => StoreMember::ROLE_STAFF,
                'permissions' => array_values(array_unique($validated['permissions'])),
                'status' => StoreMember::STATUS_ACTIVE,
            ]);
        });

        $this->activityLogger->log('store.staff.added', $store->id, $request->user(), $member, [
            'staff_user_id' => $member->user_id,
            'permissions' => $member->permissions,
        ]);

        return ApiResponse::success($member->load('user:id,name,email,status'), 'Staff member added.', 201);
    }

    public function update(Request $request, Store $store, StoreMember $member): JsonResponse
    {
        if ($member->role === StoreMember::ROLE_OWNER) {
            return ApiResponse::error('Store owner permissions cannot be modified.', 422);
        }

        $validated = $request->validate([
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['string', Rule::in(StorePermissions::all())],
            'status' => ['sometimes', Rule::in([StoreMember::STATUS_ACTIVE, StoreMember::STATUS_DISABLED])],
        ]);

        if (isset($validated['permissions'])) {
            $validated['permissions'] = array_values(array_unique($validated['permissions']));
        }

        $member->update($validated);
        $this->activityLogger->log('store.staff.updated', $store->id, $request->user(), $member);

        return ApiResponse::success($member->fresh('user:id,name,email,status'), 'Staff member updated.');
    }

    public function destroy(Request $request, Store $store, StoreMember $member): JsonResponse
    {
        if ($member->role === StoreMember::ROLE_OWNER) {
            return ApiResponse::error('Cannot remove the store owner.', 422);
        }

        $member->delete();
        $this->activityLogger->log('store.staff.removed', $store->id, $request->user(), $member);

        return ApiResponse::success(null, 'Staff member removed.');
    }
}
