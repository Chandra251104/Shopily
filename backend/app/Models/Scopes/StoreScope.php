<?php

namespace App\Models\Scopes;

use App\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * Automatically constrains all Eloquent queries to the active store_id
 * when a TenantContext is bound for the current request.
 */
class StoreScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $context = app(TenantContext::class);

        if ($context->isBypassed() || ! $context->hasStore()) {
            return;
        }

        $builder->where($model->qualifyColumn('store_id'), $context->id());
    }
}
