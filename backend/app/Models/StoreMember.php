<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use App\Support\StorePermissions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreMember extends Model
{
    use BelongsToStore, HasFactory;

    public const ROLE_OWNER = 'owner';

    public const ROLE_STAFF = 'staff';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INVITED = 'invited';

    public const STATUS_DISABLED = 'disabled';

    protected $fillable = [
        'store_id',
        'user_id',
        'role',
        'permissions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'permissions' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function isOwner(): bool
    {
        return $this->role === self::ROLE_OWNER && $this->isActive();
    }

    public function hasPermission(string $permission): bool
    {
        return StorePermissions::allows($this, $permission);
    }
}
