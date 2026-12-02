<?php

namespace App\Policies;

use App\Models\Category;
use App\Models\User;
use App\Support\StorePermissions;

class CategoryPolicy extends BaseTenantPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allows($user, StorePermissions::CATEGORIES_MANAGE)
            || $this->allows($user, StorePermissions::PRODUCTS_MANAGE);
    }

    public function manage(User $user, ?Category $category = null): bool
    {
        return $this->allows($user, StorePermissions::CATEGORIES_MANAGE, $category);
    }
}
