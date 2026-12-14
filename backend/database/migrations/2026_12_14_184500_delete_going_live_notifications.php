<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_notifications')) {
            DB::table('user_notifications')
                ->where('title', 'Going Live December 1st!')
                ->delete();
        }
    }

    public function down(): void
    {
        // One-time cleanup migration; intentionally irreversible.
    }
};
