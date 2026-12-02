<?php

namespace App\Policies;

use App\Models\Customer;
use App\Models\User;
use App\Support\StorePermissions;

class CustomerPolicy extends BaseTenantPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allows($user, StorePermissions::CUSTOMERS_VIEW);
    }

    public function view(User $user, Customer $customer): bool
    {
        return $this->allows($user, StorePermissions::CUSTOMERS_VIEW, $customer);
    }
}
