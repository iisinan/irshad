<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Company extends Model
{
    use HasFactory;

    protected $casts = [
        'fund_details' => 'array',
    ];

    protected $fillable = [
        'asset_class',
        'fund_details',
        'name',
        'symbol',
        'is_active',
        'is_sec_registered',
        'logo_url',
        'video_url',
        'video_title',
        'sector',
        'industry',
        'business_type',
        'description',
        'overview',
        'analysts_target',
        'valuation_info',
        'growth_info',
        'div_yield',
        'current_status',
        'market_cap',
        'eps',
        'pe_ratio',
        'activity_reason',
        'latest_price',
        'price_change_pct',
        'email',
        'date_listed',
        'date_of_incorporation',
    ];

    /**
     * Normalize known ticker aliases and historical typos to canonical NGX symbols.
     */
    public static function resolveSymbolAlias(string $symbol): string
    {
        $normalized = strtoupper(trim($symbol));

        return match ($normalized) {
            'DANGR', 'DANGOREF', 'DPRP' => 'DANGREF',
            default => $normalized,
        };
    }

    public function financials(): HasMany
    {
        return $this->hasMany(Financial::class);
    }

    public function latestFinancial(): HasOne
    {
        return $this->hasOne(Financial::class)->latestOfMany();
    }

    public function dividends(): HasMany
    {
        return $this->hasMany(Dividend::class);
    }

    public function latestDividend(): HasOne
    {
        return $this->hasOne(Dividend::class)->latestOfMany('pay_date');
    }

    public function status(): HasOne
    {
        return $this->hasOne(StockStatus::class);
    }

    public function marketData(): HasOne
    {
        return $this->hasOne(MarketData::class)->latestOfMany();
    }

    public function dataSources(): HasMany
    {
        return $this->hasMany(DataSource::class);
    }

    public function aaoifiScreening(): HasOne
    {
        return $this->hasOne(AaoifiScreening::class)->latestOfMany();
    }

    public function aaoifiScreenings(): HasMany
    {
        return $this->hasMany(AaoifiScreening::class);
    }

    public function dailyPrices(): HasMany
    {
        return $this->hasMany(DailyPrice::class);
    }

    public function news(): HasMany
    {
        return $this->hasMany(News::class)->orderBy('published_at', 'desc');
    }
}
