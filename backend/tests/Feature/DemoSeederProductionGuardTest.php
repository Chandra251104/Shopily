<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DemoSeederProductionGuardTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_accounts_and_sample_data_are_skipped_in_production(): void
    {
        $this->app['env'] = 'production';

        app(DatabaseSeeder::class)->run();

        $this->assertDatabaseMissing('users', ['email' => 'admin@shopily.local']);
        $this->assertDatabaseMissing('users', ['email' => 'merchant@technova.local']);
        $this->assertDatabaseMissing('stores', ['slug' => 'technova']);
    }
}
