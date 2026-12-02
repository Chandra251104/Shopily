<?php

namespace App\Policies;

use App\Models\StoreMember;
use App\Models\User;

class StoreMemberPolicy extends BaseTenantPolicy
{
    public function manage(User $user, ?StoreMember $target = null): bool
    {
        $member = $this->currentMember($user);
        if (! $member || ! $member->isOwner()) {
            return false;
        }

        if ($target !== null && ! $this->belongsToActiveStore($target)) {
            return false;
        }

        return true;
    }
}
