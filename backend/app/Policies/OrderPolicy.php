<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;
use App\Support\StorePermissions;

class OrderPolicy extends BaseTenantPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allows($user, StorePermissions::ORDERS_MANAGE);
    }

    public function manage(User $user, ?Order $order = null): bool
    {
        return $this->allows($user, StorePermissions::ORDERS_MANAGE, $order);
    }
}
