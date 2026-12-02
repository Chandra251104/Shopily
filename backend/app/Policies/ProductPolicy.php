<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;
use App\Support\StorePermissions;

class ProductPolicy extends BaseTenantPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allows($user, StorePermissions::PRODUCTS_MANAGE)
            || $this->allows($user, StorePermissions::INVENTORY_MANAGE);
    }

    public function manage(User $user, ?Product $product = null): bool
    {
        return $this->allows($user, StorePermissions::PRODUCTS_MANAGE, $product);
    }
}
