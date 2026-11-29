<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'launch_reminder_sent_at')) {
                $table->timestamp('launch_reminder_sent_at')->nullable()->after('launch_announcement_sent_at');
            }
            if (! Schema::hasColumn('users', 'go_live_email_sent_at')) {
                $table->timestamp('go_live_email_sent_at')->nullable()->after('launch_reminder_sent_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['go_live_email_sent_at', 'launch_reminder_sent_at'] as $column) {
                if (Schema::hasColumn('users', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
