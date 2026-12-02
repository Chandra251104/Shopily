<?php

namespace App\Tenancy;

use App\Models\Store;

/**
 * Request-scoped holder for the active tenant (Store).
 * Registered via $app->scoped() to guarantee isolation across requests and tests.
 */
class TenantContext
{
    private ?Store $store = null;

    private bool $bypassed = false;

    public function setStore(?Store $store): void
    {
        $this->store = $store;
    }

    public function store(): ?Store
    {
        return $this->store;
    }

    public function id(): ?int
    {
        return $this->store?->id;
    }

    public function hasStore(): bool
    {
        return $this->store !== null;
    }

    public function clear(): void
    {
        $this->store = null;
        $this->bypassed = false;
    }

    public function isBypassed(): bool
    {
        return $this->bypassed;
    }

    /**
     * Temporarily execute a callback without applying the global tenant scope.
     * Used strictly by Platform Admin services or webhook dispatchers.
     *
     * @template TReturn
     *
     * @param  callable(): TReturn  $callback
     * @return TReturn
     */
    public function withoutTenantScope(callable $callback): mixed
    {
        $previous = $this->bypassed;
        $this->bypassed = true;

        try {
            return $callback();
        } finally {
            $this->bypassed = $previous;
        }
    }
}
