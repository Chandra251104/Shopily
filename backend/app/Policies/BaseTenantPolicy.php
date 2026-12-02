<?php

namespace App\Policies;

use App\Models\StoreMember;
use App\Models\User;
use App\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Model;

abstract class BaseTenantPolicy
{
    protected function currentMember(User $user): ?StoreMember
    {
        $member = request()?->attributes->get('store_member');
        if ($member instanceof StoreMember && $member->user_id === $user->id) {
            return $member;
        }

        return null;
    }

    protected function belongsToActiveStore(Model $model): bool
    {
        $storeId = app(TenantContext::class)->id();

        return $storeId !== null && (int) $model->getAttribute('store_id') === $storeId;
    }

    protected function allows(User $user, string $permission, ?Model $model = null): bool
    {
        $member = $this->currentMember($user);
        if (! $member || ! $member->hasPermission($permission)) {
            return false;
        }

        if ($model !== null && ! $this->belongsToActiveStore($model)) {
            return false;
        }

        return true;
    }
}
