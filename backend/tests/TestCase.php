<?php

namespace Tests;

use App\Tenancy\TenantContext;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function withToken(string $token, string $type = 'Bearer'): static
    {
        $this->app['auth']->forgetGuards();
        $this->app->make(TenantContext::class)->clear();

        return parent::withToken($token, $type);
    }

    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null)
    {
        if (! isset($server['HTTP_AUTHORIZATION'])) {
            $this->app['auth']->forgetGuards();
        }
        $this->app->make(TenantContext::class)->clear();

        return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
    }
}
