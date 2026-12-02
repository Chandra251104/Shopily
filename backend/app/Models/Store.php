<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Store extends Model
{
    use HasFactory, SoftDeletes;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_SUSPENDED = 'suspended';

    public const STATUS_DEACTIVATED = 'deactivated';

    public const PLAN_STARTER = 'starter';

    public const PLAN_GROWTH = 'growth';

    public const PLAN_LIMITS = [
        self::PLAN_STARTER => ['products' => 250, 'staff' => 1],
        self::PLAN_GROWTH => ['products' => 2000, 'staff' => 5],
    ];

    protected $fillable = [
        'owner_id',
        'name',
        'slug',
        'subdomain',
        'custom_domain',
        'description',
        'logo_path',
        'banner_path',
        'email',
        'phone',
        'address',
        'currency',
        'plan',
        'status',
        'settings',
    ];

    protected function casts(): array
    {
        return [
            'settings' => 'array',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function members(): HasMany
    {
        return $this->hasMany(StoreMember::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function productLimit(): int
    {
        return self::PLAN_LIMITS[$this->plan ?? self::PLAN_STARTER]['products'];
    }

    public function staffLimit(): int
    {
        return self::PLAN_LIMITS[$this->plan ?? self::PLAN_STARTER]['staff'];
    }
}
