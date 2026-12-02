<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('order_access_token_expires_at')->nullable()->after('order_access_token_hash');
            $table->timestamp('order_access_token_revoked_at')->nullable()->after('order_access_token_expires_at');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'order_access_token_expires_at',
                'order_access_token_revoked_at',
            ]);
        });
    }
};
