<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('baskets', function (Blueprint $table) {
            if (! Schema::hasColumn('baskets', 'tagline')) {
                $table->string('tagline')->nullable()->after('name');
            }
            if (! Schema::hasColumn('baskets', 'risk_level')) {
                $table->string('risk_level', 50)->nullable()->after('category');
            }
            if (! Schema::hasColumn('baskets', 'rebalance_frequency')) {
                $table->string('rebalance_frequency', 50)->nullable()->after('risk_level');
            }
            if (! Schema::hasColumn('baskets', 'min_tier')) {
                $table->string('min_tier', 20)->nullable()->after('rebalance_frequency');
            }
        });
    }

    public function down(): void
    {
        Schema::table('baskets', function (Blueprint $table) {
            foreach (['tagline', 'risk_level', 'rebalance_frequency', 'min_tier'] as $column) {
                if (Schema::hasColumn('baskets', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
