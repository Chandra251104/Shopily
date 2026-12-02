<?php

namespace App\Support;

use App\Models\StoreMember;

final class StorePermissions
{
    public const PRODUCTS_MANAGE = 'products.manage';

    public const CATEGORIES_MANAGE = 'categories.manage';

    public const INVENTORY_MANAGE = 'inventory.manage';

    public const ORDERS_MANAGE = 'orders.manage';

    public const CUSTOMERS_VIEW = 'customers.view';

    public const ANALYTICS_VIEW = 'analytics.view';

    public const STORE_SETTINGS = 'store.settings';

    /**
     * @return list<string>
     */
    public static function all(): array
    {
        return [
            self::PRODUCTS_MANAGE,
            self::CATEGORIES_MANAGE,
            self::INVENTORY_MANAGE,
            self::ORDERS_MANAGE,
            self::CUSTOMERS_VIEW,
            self::ANALYTICS_VIEW,
            self::STORE_SETTINGS,
        ];
    }

    public static function allows(StoreMember $member, string $permission): bool
    {
        if (! $member->isActive()) {
            return false;
        }

        if ($member->role === 'owner') {
            return true;
        }

        $permissions = $member->permissions ?? [];

        return in_array($permission, $permissions, true);
    }
}
