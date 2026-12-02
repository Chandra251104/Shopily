<?php

namespace App\Models\Concerns;

use App\Models\Scopes\StoreScope;
use App\Models\Store;
use App\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Enforces row-level multi-tenancy on any Eloquent model owned by a Store.
 */
trait BelongsToStore
{
    public static function bootBelongsToStore(): void
    {
        static::addGlobalScope(new StoreScope());

        static::creating(function (Model $model): void {
            if (! empty($model->store_id)) {
                return;
            }

            $context = app(TenantContext::class);
            if ($context->hasStore()) {
                $model->store_id = $context->id();
            }
        });
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function scopeForStore(Builder $query, Store|int $store): Builder
    {
        $storeId = $store instanceof Store ? $store->id : $store;

        return $query->withoutGlobalScope(StoreScope::class)
            ->where($this->qualifyColumn('store_id'), $storeId);
    }
}
