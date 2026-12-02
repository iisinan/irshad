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

        $canonical = DB::table('companies')->where('symbol', 'DANGREF')->first();
        $aliases = ['DANGR', 'DANGOREF', 'DPRP'];

        if ($canonical) {
            foreach ($aliases as $aliasSymbol) {
                $aliasCompany = DB::table('companies')->where('symbol', $aliasSymbol)->first();
                if (! $aliasCompany) {
                    continue;
                }

                DB::transaction(function () use ($aliasCompany, $canonical, $aliasSymbol) {
                    if (Schema::hasTable('holdings')) {
                        $aliasHoldings = DB::table('holdings')->where('symbol', $aliasSymbol)->get();
                        foreach ($aliasHoldings as $old) {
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
                        $aliasWatchlists = DB::table('watchlists')->where('symbol', $aliasSymbol)->get();
                        foreach ($aliasWatchlists as $wl) {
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
                            ->where('company_id', $aliasCompany->id)
                            ->update(['company_id' => $canonical->id, 'updated_at' => now()]);
                    }

                    if (Schema::hasTable('baskets')) {
                        foreach (DB::table('baskets')->get(['id', 'symbols']) as $basket) {
                            $syms = is_array($basket->symbols)
                                ? $basket->symbols
                                : (json_decode((string) $basket->symbols, true) ?: []);
                            if (in_array($aliasSymbol, $syms, true)) {
                                $updated = array_values(array_unique(array_map(
                                    fn ($s) => strtoupper((string) $s) === $aliasSymbol ? 'DANGREF' : strtoupper((string) $s),
                                    $syms
                                )));
                                DB::table('baskets')->where('id', $basket->id)->update([
                                    'symbols' => json_encode($updated),
                                    'updated_at' => now(),
                                ]);
                            }
                        }
                    }

                    DB::table('companies')->where('id', $aliasCompany->id)->delete();
                });
            }
        }

        // Hide any remaining unverified user-added custom placeholders from public market listings
        if (Schema::hasColumn('companies', 'is_active') && Schema::hasColumn('companies', 'activity_reason')) {
            DB::table('companies')
                ->where('is_active', true)
                ->where('activity_reason', 'like', 'User-added%')
                ->update(['is_active' => false, 'updated_at' => now()]);
        }

        try {
            Cache::tags(['stocks'])->flush();
        } catch (\Throwable) {
        }
        foreach (array_merge($aliases, ['DANGREF']) as $sym) {
            Cache::forget("stocks.show.full.{$sym}");
        }
    }

    public function down(): void
    {
        // One-way cleanup of alias duplicates and user-added placeholder visibility.
    }
};
