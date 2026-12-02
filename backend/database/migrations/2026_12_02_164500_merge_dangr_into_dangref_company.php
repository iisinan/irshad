<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('companies')) {
            return;
        }

        $dangr = DB::table('companies')->where('symbol', 'DANGR')->first();
        $dangref = DB::table('companies')->where('symbol', 'DANGREF')->first();

        if (! $dangr || ! $dangref) {
            return;
        }

        DB::transaction(function () use ($dangr, $dangref) {
            if (Schema::hasTable('holdings')) {
                $dangrHoldings = DB::table('holdings')->where('symbol', 'DANGR')->get();
                foreach ($dangrHoldings as $old) {
                    $existing = DB::table('holdings')
                        ->where('user_id', $old->user_id)
                        ->where('symbol', 'DANGREF')
                        ->first();

                    if ($existing) {
                        $oldShares = (float) $old->shares;
                        $existingShares = (float) $existing->shares;
                        $totalShares = $oldShares + $existingShares;

                        $oldPrice = $old->average_buy_price !== null && (float) $old->average_buy_price > 0
                            ? (float) $old->average_buy_price
                            : null;
                        $existingPrice = $existing->average_buy_price !== null && (float) $existing->average_buy_price > 0
                            ? (float) $existing->average_buy_price
                            : null;

                        if ($oldPrice !== null && $existingPrice !== null && $totalShares > 0) {
                            $mergedPrice = round((($oldShares * $oldPrice) + ($existingShares * $existingPrice)) / $totalShares, 4);
                        } else {
                            $mergedPrice = $existingPrice ?? $oldPrice;
                        }

                        DB::table('holdings')->where('id', $existing->id)->update([
                            'shares' => $totalShares,
                            'average_buy_price' => $mergedPrice,
                            'purchase_date' => $existing->purchase_date ?? $old->purchase_date,
                            'updated_at' => now(),
                        ]);
                        DB::table('holdings')->where('id', $old->id)->delete();
                    } else {
                        DB::table('holdings')->where('id', $old->id)->update([
                            'symbol' => 'DANGREF',
                            'updated_at' => now(),
                        ]);
                    }

                    Cache::forget("portfolio_data_{$old->user_id}");
                }
            }

            if (Schema::hasTable('watchlists')) {
                $dangrWatchlists = DB::table('watchlists')->where('symbol', 'DANGR')->get();
                foreach ($dangrWatchlists as $wl) {
                    $exists = DB::table('watchlists')
                        ->where('user_id', $wl->user_id)
                        ->where('symbol', 'DANGREF')
                        ->exists();

                    if ($exists) {
                        DB::table('watchlists')->where('id', $wl->id)->delete();
                    } else {
                        DB::table('watchlists')->where('id', $wl->id)->update([
                            'symbol' => 'DANGREF',
                            'updated_at' => now(),
                        ]);
                    }
                }
            }

            if (Schema::hasTable('price_alerts') && Schema::hasColumn('price_alerts', 'company_id')) {
                DB::table('price_alerts')
                    ->where('company_id', $dangr->id)
                    ->update(['company_id' => $dangref->id, 'updated_at' => now()]);
            }

            if (Schema::hasTable('baskets')) {
                foreach (DB::table('baskets')->get(['id', 'symbols']) as $basket) {
                    $syms = is_array($basket->symbols)
                        ? $basket->symbols
                        : (json_decode((string) $basket->symbols, true) ?: []);
                    if (in_array('DANGR', $syms, true)) {
                        $updated = array_values(array_unique(array_map(
                            fn ($s) => strtoupper((string) $s) === 'DANGR' ? 'DANGREF' : strtoupper((string) $s),
                            $syms
                        )));
                        DB::table('baskets')->where('id', $basket->id)->update([
                            'symbols' => json_encode($updated),
                            'updated_at' => now(),
                        ]);
                    }
                }
            }

            DB::table('companies')->where('id', $dangr->id)->delete();
        });

        try {
            Cache::tags(['stocks'])->flush();
        } catch (\Throwable) {
        }
        Cache::forget('stocks.show.full.DANGR');
        Cache::forget('stocks.show.full.DANGREF');
    }

    public function down(): void
    {
        // One-way data cleanup of duplicate DANGR record into canonical DANGREF.
    }
};
