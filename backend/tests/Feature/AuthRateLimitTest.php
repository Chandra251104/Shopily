<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_is_limited_to_five_attempts_per_email_and_ip_per_minute(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'victim@example.com',
                'password' => 'incorrect-password',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'victim@example.com',
            'password' => 'incorrect-password',
        ])->assertTooManyRequests();

        // Email and IP both form the bucket: another email or another IP has its own allowance.
        $this->postJson('/api/v1/auth/login', [
            'email' => 'other@example.com',
            'password' => 'incorrect-password',
        ])->assertUnauthorized();

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.2'])
            ->postJson('/api/v1/auth/login', [
                'email' => 'victim@example.com',
                'password' => 'incorrect-password',
            ])->assertUnauthorized();
    }

    public function test_registration_is_limited_to_five_attempts_per_ip_per_minute(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/register', [
                'name' => 'New Customer',
                'email' => "new{$attempt}@example.com",
                'password' => 'SecurePassword123!',
                'password_confirmation' => 'SecurePassword123!',
            ])->assertCreated();
        }

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Blocked Customer',
            'email' => 'blocked@example.com',
            'password' => 'SecurePassword123!',
            'password_confirmation' => 'SecurePassword123!',
        ])->assertTooManyRequests();
    }
}
