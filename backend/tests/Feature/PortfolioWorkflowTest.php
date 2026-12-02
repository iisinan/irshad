<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Holding;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortfolioWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private Plan $freePlan;
    private Plan $proPlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(PlanSeeder::class);
        $this->freePlan = Plan::where('slug', 'free')->firstOrFail();
        $this->proPlan = Plan::where('slug', 'pro')->firstOrFail();
    }

    private function makeCompany(string $symbol, string $status = 'halal', float $price = 100.0): Company
    {
        return Company::create([
            'symbol' => $symbol,
            'name' => "{$symbol} Plc",
            'sector' => 'Industrials',
            'current_status' => $status,
            'latest_price' => $price,
            'is_active' => true,
        ]);
    }

    public function test_bulk_store_merges_existing_holding_and_duplicate_rows_with_weighted_average(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->makeCompany('DANGCEM', 'halal', 500.0);

        Holding::create([
            'user_id' => $user->id,
            'symbol' => 'DANGCEM',
            'shares' => 100,
            'average_buy_price' => 400,
            'purchase_date' => '2025-01-10',
        ]);

        Sanctum::actingAs($user);

        // Add 100 @ 500 and another 200 @ 550 in same request -> total 400 shares, weighted avg (40000 + 50000 + 110000)/400 = 500
        $response = $this->postJson('/api/v1/portfolio/bulk', [
            'holdings' => [
                [
                    'symbol' => 'dangcem',
                    'shares' => 100,
                    'average_buy_price' => 500,
                    'purchase_date' => '2025-06-01',
                ],
                [
                    'symbol' => 'DANGCEM',
                    'shares' => 200,
                    'average_buy_price' => 550,
                    'purchase_date' => '2025-07-01',
                ],
            ],
        ]);

        $response->assertOk();

        $holding = Holding::where('user_id', $user->id)->where('symbol', 'DANGCEM')->firstOrFail();
        $this->assertEqualsWithDelta(400.0, (float) $holding->shares, 0.0001);
        $this->assertEqualsWithDelta(500.0, (float) $holding->average_buy_price, 0.01);
        $this->assertSame('2025-01-10', $holding->purchase_date->toDateString());
    }

    public function test_store_accumulates_shares_and_supports_replace_mode(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->makeCompany('MTNN', 'halal', 250.0);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/portfolio', [
            'symbol' => 'MTNN',
            'shares' => 50,
            'average_buy_price' => 200,
            'purchase_date' => '2025-02-01',
        ])->assertOk();

        $this->postJson('/api/v1/portfolio', [
            'symbol' => 'MTNN',
            'shares' => 50,
            'average_buy_price' => 300,
            'purchase_date' => '2025-03-01',
        ])->assertOk();

        $holding = Holding::where('user_id', $user->id)->where('symbol', 'MTNN')->firstOrFail();
        $this->assertEqualsWithDelta(100.0, (float) $holding->shares, 0.0001);
        $this->assertEqualsWithDelta(250.0, (float) $holding->average_buy_price, 0.01);

        $this->postJson('/api/v1/portfolio', [
            'symbol' => 'MTNN',
            'shares' => 25,
            'average_buy_price' => 280,
            'purchase_date' => '2025-04-01',
            'mode' => 'replace',
        ])->assertOk();

        $holding->refresh();
        $this->assertEqualsWithDelta(25.0, (float) $holding->shares, 0.0001);
        $this->assertEqualsWithDelta(280.0, (float) $holding->average_buy_price, 0.01);
        $this->assertSame('2025-04-01', $holding->purchase_date->toDateString());
    }

    public function test_bulk_store_allows_adding_to_existing_holding_at_limit_but_blocks_new_symbol(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $this->freePlan->id,
            'billing_cycle' => 'quarterly',
            'status' => 'active',
            'auto_renew' => false,
            'renews_at' => now()->addMonths(3),
            'ends_at' => now()->addMonths(3),
        ]);

        foreach (['AAA', 'BBB', 'CCC'] as $sym) {
            $this->makeCompany($sym);
            Holding::create([
                'user_id' => $user->id,
                'symbol' => $sym,
                'shares' => 10,
                'average_buy_price' => 100,
            ]);
        }
        $this->makeCompany('DDD');

        Sanctum::actingAs($user);

        // Adding shares to existing symbol AAA succeeds even at 3/3 limit
        $this->postJson('/api/v1/portfolio/bulk', [
            'holdings' => [
                ['symbol' => 'AAA', 'shares' => 5, 'average_buy_price' => 120],
            ],
        ])->assertOk();

        // Adding new symbol DDD hits tier limit (403 upgrade_required)
        $this->postJson('/api/v1/portfolio/bulk', [
            'holdings' => [
                ['symbol' => 'DDD', 'shares' => 5, 'average_buy_price' => 100],
            ],
        ])->assertStatus(403)
          ->assertJsonPath('upgrade_required', true)
          ->assertJsonPath('feature', 'portfolio_limit');
    }

    public function test_update_rejects_renaming_symbol_to_existing_holding_and_destroy_scopes_to_owner(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $other = User::factory()->create(['email_verified_at' => now()]);

        $first = Holding::create([
            'user_id' => $user->id,
            'symbol' => 'DANGCEM',
            'shares' => 10,
            'average_buy_price' => 400,
        ]);
        Holding::create([
            'user_id' => $user->id,
            'symbol' => 'MTNN',
            'shares' => 20,
            'average_buy_price' => 200,
        ]);
        $othersHolding = Holding::create([
            'user_id' => $other->id,
            'symbol' => 'BUAFOODS',
            'shares' => 30,
            'average_buy_price' => 300,
        ]);

        Sanctum::actingAs($user);

        // Renaming first holding to MTNN returns clean 422 instead of DB constraint 500
        $this->putJson("/api/v1/portfolio/{$first->id}", [
            'symbol' => 'MTNN',
            'shares' => 10,
            'average_buy_price' => 400,
        ])->assertStatus(422);

        // Cannot delete another user's holding
        $this->deleteJson("/api/v1/portfolio/{$othersHolding->id}")->assertStatus(404);
        $this->assertDatabaseHas('holdings', ['id' => $othersHolding->id]);

        // Can delete own holding and clears portfolio cache
        Cache::put("portfolio_data_{$user->id}", ['stale' => true], 60);
        $this->deleteJson("/api/v1/portfolio/{$first->id}")->assertOk();
        $this->assertDatabaseMissing('holdings', ['id' => $first->id]);
        $this->assertFalse(Cache::has("portfolio_data_{$user->id}"));
    }

    public function test_dangr_resolves_to_dangref_and_auto_created_tickers_stay_inactive(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $dangref = $this->makeCompany('DANGREF', 'halal', 617.02);

        Sanctum::actingAs($user);

        // Adding DANGR resolves to canonical DANGREF instead of creating a duplicate company
        $this->postJson('/api/v1/portfolio/bulk', [
            'holdings' => [
                ['symbol' => 'DANGR', 'shares' => 10, 'average_buy_price' => 550],
                ['symbol' => 'NEWXYZ', 'shares' => 5, 'average_buy_price' => 25],
            ],
        ])->assertOk();

        $this->assertDatabaseHas('holdings', [
            'user_id' => $user->id,
            'symbol' => 'DANGREF',
        ]);
        $this->assertDatabaseMissing('companies', ['symbol' => 'DANGR']);

        $autoCreated = Company::where('symbol', 'NEWXYZ')->firstOrFail();
        $this->assertFalse((bool) $autoCreated->is_active);

        // Public market endpoints only return active companies
        $ngxList = $this->getJson('/api/v1/stocks/ngx')->assertOk();
        $symbols = collect($ngxList->json('data.data') ?? $ngxList->json('data'))->pluck('symbol')->all();
        $this->assertContains($dangref->symbol, $symbols);
        $this->assertNotContains('NEWXYZ', $symbols);
    }
}
