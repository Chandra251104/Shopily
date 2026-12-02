<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class ActivityLogger
{
    public function log(
        string $action,
        ?int $storeId = null,
        ?User $user = null,
        ?Model $subject = null,
        array $metadata = [],
        ?string $actorRole = null,
        ?string $ipAddress = null
    ): ActivityLog {
        return ActivityLog::create([
            'store_id' => $storeId,
            'user_id' => $user?->id,
            'actor_role' => $actorRole ?? ($user?->is_platform_admin ? 'platform_admin' : null),
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject?->getKey(),
            'metadata' => $metadata,
            'ip_address' => $ipAddress ?? request()?->ip(),
            'created_at' => now(),
        ]);
    }
}
