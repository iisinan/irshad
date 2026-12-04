<?php

namespace App\Console\Commands;

use App\Models\Company;
use App\Models\DailyPrice;
use App\Models\Holding;
use App\Models\MarketData;
use App\Models\PriceAlert;
use Illuminate\Console\Command;
use Illuminate\Http\Client\Pool;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SyncLivePricesCommand extends Command
{
    protected $signature = 'app:sync-live-prices {--batch=15 : Number of concurrent HTTP requests per batch}';

    protected $description = 'Fast concurrent scraper for live NGX stock prices, volume, and market cap during trading hours.';

    public function handle(): int
    {
        $startTime = microtime(true);
        $companies = Company::all();

        if ($companies->isEmpty()) {
            $this->error('No companies found in database.');

            return self::FAILURE;
        }

        $batchSize = max(1, (int) $this->option('batch'));
        $todayStr = now('Africa/Lagos')->toDateString();
        $changedSymbols = [];
        $updatedCount = 0;
        $failedCount = 0;

        foreach ($companies->chunk($batchSize) as $chunk) {
            $responses = Http::pool(function (Pool $pool) use ($chunk) {
                foreach ($chunk as $company) {
                    $pool->as($company->symbol)
                        ->withUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36')
                        ->timeout(10)
                        ->get("https://koboterminal.com/stocks/{$company->symbol}");
                }
            });

            foreach ($chunk as $company) {
                $response = $responses[$company->symbol] ?? null;

                if (! $response || $response instanceof \Throwable || ! $response->successful()) {
                    $failedCount++;
                    continue;
                }

                $html = $response->body();
                if (! preg_match('/window\.__SSR_STOCK__\s*=\s*(.*?);<\/script>/', $html, $stockMatches)) {
                    continue;
                }

                $stockData = json_decode($stockMatches[1], true);
                if (! is_array($stockData) || ! isset($stockData['current_price'])) {
                    continue;
                }

                $newPrice = (float) $stockData['current_price'];
                $oldPrice = (float) ($company->latest_price ?? 0);
                $priceChanged = abs($newPrice - $oldPrice) > 0.0001;

                $tradeDate = isset($stockData['trade_date'])
                    ? substr($stockData['trade_date'], 0, 10)
                    : $todayStr;

                MarketData::updateOrCreate(
                    [
                        'company_id' => $company->id,
                        'ticker' => $company->symbol,
                        'last_trading_date' => $tradeDate,
                    ],
                    [
                        'latest_price' => $newPrice,
                        'daily_change' => $stockData['change'] ?? null,
                        'percentage_change' => $stockData['change_percent'] ?? null,
                        'market_capitalisation' => $stockData['market_cap'] ?? null,
                        'volume' => $stockData['volume'] ?? null,
                        'shares_outstanding' => $stockData['shares_outstanding'] ?? null,
                        'fifty_two_week_high' => $stockData['high_52w'] ?? null,
                        'fifty_two_week_low' => $stockData['low_52w'] ?? null,
                        'open_price' => $stockData['open_price'] ?? null,
                        'previous_close' => $stockData['previous_close'] ?? null,
                    ]
                );

                DailyPrice::updateOrCreate(
                    [
                        'company_id' => $company->id,
                        'date' => $todayStr,
                    ],
                    [
                        'price' => $newPrice,
                        'volume' => $stockData['volume'] ?? 0,
                    ]
                );

                $company->latest_price = $newPrice;
                $company->price_change = $stockData['change'] ?? $company->price_change;
                $company->price_change_pct = $stockData['change_percent'] ?? $company->price_change_pct;
                $company->market_cap = $stockData['market_cap'] ?? $company->market_cap;
                $company->shares_outstanding = $stockData['shares_outstanding'] ?? $company->shares_outstanding;
                $company->{'52w_high'} = $stockData['high_52w'] ?? $company->{'52w_high'};
                $company->{'52w_low'} = $stockData['low_52w'] ?? $company->{'52w_low'};
                $company->save();

                $updatedCount++;

                if ($priceChanged) {
                    $changedSymbols[] = $company->symbol;
                }
            }
        }

        if (! empty($changedSymbols)) {
            $this->invalidateCaches($changedSymbols);
            $this->triggerPriceAlertsIfNeeded($changedSymbols);
        }

        $elapsed = round(microtime(true) - $startTime, 2);
        $this->info("Live price sync finished in {$elapsed}s: {$updatedCount} synced, " . count($changedSymbols) . " price changes, {$failedCount} failed.");

        if (! empty($changedSymbols)) {
            Log::info('SyncLivePrices: updated prices for ' . implode(', ', $changedSymbols));
        }

        return self::SUCCESS;
    }

    private function invalidateCaches(array $changedSymbols): void
    {
        try {
            if (Cache::supportsTags()) {
                Cache::tags(['stocks'])->flush();
            } else {
                for ($page = 1; $page <= 10; $page++) {
                    Cache::forget("stocks.index.page.{$page}");
                }
                Cache::forget('stocks.index');

                foreach ($changedSymbols as $symbol) {
                    Cache::forget("stocks.show.full.{$symbol}");
                }
            }

            $affectedUserIds = Holding::whereIn('symbol', $changedSymbols)
                ->distinct()
                ->pluck('user_id');

            foreach ($affectedUserIds as $userId) {
                Cache::forget("portfolio_data_{$userId}");
            }
        } catch (\Throwable $e) {
            Log::warning('SyncLivePrices cache invalidation error: ' . $e->getMessage());
        }
    }

    private function triggerPriceAlertsIfNeeded(array $changedSymbols): void
    {
        try {
            $hasAlerts = PriceAlert::where('is_active', true)
                ->whereHas('company', fn ($q) => $q->whereIn('symbol', $changedSymbols))
                ->exists();

            if ($hasAlerts) {
                Artisan::call('alerts:process');
            }
        } catch (\Throwable $e) {
            Log::warning('SyncLivePrices alert trigger error: ' . $e->getMessage());
        }
    }
}
