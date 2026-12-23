<?php

namespace Tests\Feature;

use App\Models\AaoifiScreening;
use App\Models\Company;
use App\Models\Dividend;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class InstitutionPortalTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('institutional_api_keys');
        Schema::dropIfExists('institutional_portfolios');
        Schema::dropIfExists('baskets');
        Schema::dropIfExists('watchlists');
        Schema::dropIfExists('holdings');
        Schema::dropIfExists('dividends');
        Schema::dropIfExists('aaoifi_screenings');
        Schema::dropIfExists('companies');
        Schema::dropIfExists('personal_access_tokens');
        Schema::dropIfExists('user_usages');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
        Schema::dropIfExists('users');

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password')->nullable();
            $table->string('phone_number')->nullable();
            $table->string('location')->nullable();
            $table->string('role')->default('user');
            $table->string('institution_name')->nullable();
            $table->string('institution_type')->nullable();
            $table->string('plan')->default('free');
            $table->json('preferences')->nullable();
            $table->timestamp('welcome_email_sent_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('personal_access_tokens', function (Blueprint $table) {
            $table->id();
            $table->morphs('tokenable');
            $table->string('name');
            $table->string('token', 64)->unique();
            $table->text('abilities')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->json('features')->nullable();
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->foreignId('plan_id');
            $table->string('status')->default('active');
            $table->timestamp('ends_at')->nullable();
            $table->timestamps();
        });

        Schema::create('user_usages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('feature');
            $table->unsignedInteger('used_count')->default(0);
            $table->date('period_start')->nullable();
            $table->date('period_end')->nullable();
            $table->timestamps();
        });

        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('symbol')->unique();
            $table->string('name');
            $table->string('sector')->nullable();
            $table->string('asset_class')->default('equity');
            $table->string('current_status')->nullable();
            $table->decimal('latest_price', 14, 2)->nullable();
            $table->decimal('price_change_pct', 8, 2)->nullable();
            $table->decimal('market_cap', 20, 2)->nullable();
            $table->string('logo_url')->nullable();
            $table->text('activity_reason')->nullable();
            $table->json('fund_details')->nullable();
            $table->timestamps();
        });

        Schema::create('aaoifi_screenings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id');
            $table->string('business_status')->nullable();
            $table->json('business_reasoning')->nullable();
            $table->decimal('debt_ratio', 8, 4)->nullable();
            $table->string('debt_status')->nullable();
            $table->decimal('cash_ratio', 8, 4)->nullable();
            $table->string('cash_status')->nullable();
            $table->decimal('impermissible_income_ratio', 8, 4)->nullable();
            $table->string('impermissible_income_status')->nullable();
            $table->string('final_status')->nullable();
            $table->json('financial_data_used')->nullable();
            $table->string('reporting_period')->nullable();
            $table->integer('reporting_year')->nullable();
            $table->timestamps();
        });

        Schema::create('dividends', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id');
            $table->decimal('amount', 12, 4)->default(0);
            $table->string('currency', 8)->default('NGN');
            $table->string('status')->default('paid');
            $table->timestamp('pay_date')->nullable();
            $table->timestamps();
        });

        Schema::create('holdings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('symbol');
            $table->decimal('shares', 16, 4)->default(0);
            $table->decimal('average_buy_price', 14, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('watchlists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('symbol');
            $table->timestamps();
        });

        Schema::create('baskets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable();
            $table->string('name');
            $table->timestamps();
        });

        Schema::create('institutional_portfolios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('name');
            $table->string('fund_code')->nullable();
            $table->string('benchmark')->nullable();
            $table->string('currency', 10)->default('NGN');
            $table->json('holdings_payload');
            $table->json('summary_snapshot')->nullable();
            $table->json('factsheet_meta')->nullable();
            $table->timestamps();
        });

        Schema::create('institutional_api_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('name', 120);
            $table->string('key_prefix', 24);
            $table->string('key_hash', 64)->unique();
            $table->json('scopes')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();
        });
    }

    private function seedSampleEquities(): void
    {
        app()->instance('verdict.unlock', true);
        $dangcem = Company::create([
            'symbol' => 'DANGCEM',
            'name' => 'Dangote Cement PLC',
            'sector' => 'INDUSTRIAL GOODS',
            'asset_class' => 'equity',
            'current_status' => 'halal',
            'latest_price' => 1469.90,
            'market_cap' => 24802444743045,
        ]);
        AaoifiScreening::create([
            'company_id' => $dangcem->id,
            'business_status' => 'pass',
            'debt_ratio' => 3.02,
            'debt_status' => 'pass',
            'cash_ratio' => 3.16,
            'cash_status' => 'pass',
            'impermissible_income_ratio' => 0.63,
            'impermissible_income_status' => 'pass',
            'final_status' => 'halal',
            'reporting_period' => 'Q3',
            'reporting_year' => 2026,
        ]);
        Dividend::create([
            'company_id' => $dangcem->id,
            'amount' => 45.00,
            'currency' => 'NGN',
            'status' => 'paid',
            'pay_date' => now()->subMonths(2),
        ]);

        $zenith = Company::create([
            'symbol' => 'ZENITHBANK',
            'name' => 'Zenith Bank PLC',
            'sector' => 'Financial Services',
            'asset_class' => 'equity',
            'current_status' => 'non-compliant',
            'latest_price' => 115.90,
            'market_cap' => 3600000000000,
        ]);
        AaoifiScreening::create([
            'company_id' => $zenith->id,
            'business_status' => 'fail',
            'debt_ratio' => 0,
            'debt_status' => 'pass',
            'cash_ratio' => 0,
            'cash_status' => 'pass',
            'impermissible_income_ratio' => 0,
            'impermissible_income_status' => 'fail',
            'final_status' => 'non-compliant',
            'reporting_period' => 'Q3',
            'reporting_year' => 2026,
        ]);

        $jaiz = Company::create([
            'symbol' => 'JAIZBANK',
            'name' => 'Jaiz Bank PLC',
            'sector' => 'Financial Services',
            'asset_class' => 'equity',
            'current_status' => 'halal',
            'latest_price' => 7.10,
            'market_cap' => 316584813357,
        ]);
        AaoifiScreening::create([
            'company_id' => $jaiz->id,
            'business_status' => 'pass',
            'debt_ratio' => 0,
            'debt_status' => 'pass',
            'cash_ratio' => 0,
            'cash_status' => 'pass',
            'impermissible_income_ratio' => 0,
            'impermissible_income_status' => 'pass',
            'final_status' => 'halal',
            'reporting_period' => 'Q3',
            'reporting_year' => 2026,
        ]);

        $hbmng = Company::create([
            'symbol' => 'HBMNG',
            'name' => 'HBMNG (Lafarge Africa)',
            'sector' => 'Industrial Goods',
            'asset_class' => 'equity',
            'current_status' => 'halal',
            'latest_price' => 325.00,
            'market_cap' => 5235033536200,
        ]);
        AaoifiScreening::create([
            'company_id' => $hbmng->id,
            'business_status' => 'pass',
            'debt_ratio' => 0,
            'debt_status' => 'pass',
            'cash_ratio' => 1.83,
            'cash_status' => 'pass',
            'impermissible_income_ratio' => 3.63,
            'impermissible_income_status' => 'pass',
            'final_status' => 'halal',
            'reporting_period' => 'Q3',
            'reporting_year' => 2026,
        ]);
        app()->instance('verdict.unlock', false);
    }

    public function test_institution_registration_requires_admin_approval(): void
    {
        $res = $this->postJson('/api/v1/register', [
            'name' => 'Amina Bello',
            'email' => 'amina.lotus.inst@gmail.com',
            'password' => 'Xk9#mQp2!zR8',
            'password_confirmation' => 'Xk9#mQp2!zR8',
            'account_type' => 'institution',
            'institution_name' => 'Lotus Capital Limited',
            'institution_type' => 'Asset / Fund Manager',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.user.role', 'user')
            ->assertJsonPath('data.user.institution_name', 'Lotus Capital Limited')
            ->assertJsonPath('data.institution_pending', true);

        $this->assertDatabaseHas('users', [
            'email' => 'amina.lotus.inst@gmail.com',
            'role' => 'user',
            'institution_name' => 'Lotus Capital Limited',
        ]);

        $pendingUser = User::where('email', 'amina.lotus.inst@gmail.com')->firstOrFail();
        $this->assertTrue((bool) ($pendingUser->preferences['institution_request_pending'] ?? false));

        $this->actingAs($pendingUser, 'sanctum')
            ->getJson('/api/v1/institution/portfolios')
            ->assertStatus(403);
    }

    public function test_standard_user_is_forbidden_from_institution_endpoints(): void
    {
        $retailUser = User::factory()->create(['role' => 'user']);

        $this->actingAs($retailUser, 'sanctum')
            ->getJson('/api/v1/institution/portfolios')
            ->assertStatus(403);
    }

    public function test_institution_can_upload_csv_screen_and_get_rebalancing_suggestions(): void
    {
        $this->seedSampleEquities();
        $institutionUser = User::factory()->create([
            'role' => 'institution',
            'institution_name' => 'Norrenberger Asset Management',
        ]);

        $csvContent = "Symbol,Shares\nWAPCO,100\nDANGCEM,200\nZENITHBANK,1000\n";
        $file = UploadedFile::fake()->createWithContent('book.csv', $csvContent);

        $res = $this->actingAs($institutionUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $file]);

        $res->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.summary.holdings_count', 3)
            ->assertJsonPath('data.summary.compliant_count', 2)
            ->assertJsonPath('data.summary.non_compliant_count', 1);

        $holdings = collect($res->json('data.holdings'));
        $this->assertNotNull($holdings->firstWhere('symbol', 'HBMNG'));

        $suggestions = $res->json('data.rebalancing_suggestions');
        $this->assertNotEmpty($suggestions);
        $this->assertSame('ZENITHBANK', $suggestions[0]['source_symbol']);
        $this->assertNotEmpty($suggestions[0]['replacements'], json_encode($res->json('data')));
        $this->assertSame('JAIZBANK', $suggestions[0]['replacements'][0]['symbol']);
    }

    public function test_institution_can_save_list_and_delete_mandates_with_isolation(): void
    {
        $this->seedSampleEquities();

        $instA = User::factory()->create(['role' => 'institution', 'institution_name' => 'Bank A']);
        $instB = User::factory()->create(['role' => 'institution', 'institution_name' => 'Bank B']);

        $saveRes = $this->actingAs($instA, 'sanctum')
            ->postJson('/api/v1/institution/portfolios', [
                'name' => 'Ethical Equity Sleeve',
                'holdings_payload' => [
                    ['symbol' => 'DANGCEM', 'shares' => 500],
                    ['symbol' => 'JAIZBANK', 'shares' => 10000],
                ],
                'factsheet_meta' => ['theme' => 'lotus', 'ticker' => 'ETH-A'],
            ]);

        $saveRes->assertStatus(200)
            ->assertJsonPath('data.portfolio.name', 'Ethical Equity Sleeve');

        $portfolioId = $saveRes->json('data.portfolio.id');

        $this->actingAs($instB, 'sanctum')
            ->getJson('/api/v1/institution/portfolios')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        $this->actingAs($instB, 'sanctum')
            ->deleteJson("/api/v1/institution/portfolios/{$portfolioId}")
            ->assertStatus(404);

        $this->actingAs($instA, 'sanctum')
            ->deleteJson("/api/v1/institution/portfolios/{$portfolioId}")
            ->assertStatus(200);
    }

    public function test_public_demo_presets_endpoint_returns_lotus_and_norrenberger(): void
    {
        $this->seedSampleEquities();

        $res = $this->getJson('/api/v1/institution/demo-presets');
        $res->assertStatus(200)
            ->assertJsonPath('data.lotus_etf.ticker', 'LOTUSHAL15')
            ->assertJsonPath('data.norrenberger_fund.fund_name', 'Norrenberger Islamic Fund')
            ->assertJsonPath('data.balanced_fund.id', 'balanced_fund')
            ->assertJsonStructure([
                'data' => [
                    'mixed_institutional_book' => [
                        'summary' => ['top_5_concentration_pct', 'indicative_zakat_per_unit', 'total_zakatable_amount'],
                        'smart_brief' => ['readiness', 'suggested_commentary', 'auto_rebalance_plan'],
                    ],
                ],
            ]);
    }

    public function test_workspace_starts_empty_for_new_institutions_and_isolates_saved_data(): void
    {
        $this->seedSampleEquities();

        $lotusUser = User::factory()->create([
            'role' => 'institution',
            'email' => 'lotus@iirshad.com',
            'institution_name' => 'Lotus Capital Limited',
        ]);
        $norrenUser = User::factory()->create([
            'role' => 'institution',
            'email' => 'norrenberger@iirshad.com',
            'institution_name' => 'Norrenberger Asset Management Limited',
        ]);
        $brokerUser = User::factory()->create([
            'role' => 'institution',
            'email' => 'desk@stanbicbroker.example',
            'institution_name' => 'Stanbic Stockbrokers',
        ]);
        $adminUser = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@iirshad.com',
        ]);

        // All newly created institution accounts start with zero pre-loaded data
        foreach ([$lotusUser, $norrenUser, $brokerUser] as $instUser) {
            $this->actingAs($instUser, 'sanctum')
                ->getJson('/api/v1/institution/workspace')
                ->assertStatus(200)
                ->assertJsonPath('data.tenant_key', 'custom')
                ->assertJsonPath('data.lotus_etf', null)
                ->assertJsonPath('data.norrenberger_fund', null)
                ->assertJsonPath('data.balanced_fund', null)
                ->assertJsonCount(0, 'data.saved_portfolios');
        }

        // Once Lotus uploads & saves a mandate, ONLY Lotus sees it
        $this->actingAs($lotusUser, 'sanctum')
            ->postJson('/api/v1/institution/portfolios', [
                'name' => 'Uploaded Lotus Book',
                'holdings_payload' => [
                    ['symbol' => 'DANGCEM', 'shares' => 250],
                ],
            ])
            ->assertStatus(200);

        $this->actingAs($lotusUser, 'sanctum')
            ->getJson('/api/v1/institution/workspace')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data.saved_portfolios')
            ->assertJsonPath('data.saved_portfolios.0.name', 'Uploaded Lotus Book');

        $this->actingAs($brokerUser, 'sanctum')
            ->getJson('/api/v1/institution/workspace')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data.saved_portfolios');

        // Admin still receives demo presets for review/demonstration
        $this->actingAs($adminUser, 'sanctum')
            ->getJson('/api/v1/institution/workspace')
            ->assertStatus(200)
            ->assertJsonPath('data.tenant_key', 'admin')
            ->assertJsonPath('data.lotus_etf.ticker', 'LOTUSHAL15');
    }

    public function test_institution_can_generate_api_key_and_call_b2b_pretrade_guardrail_and_revoke(): void
    {
        $this->seedSampleEquities();

        $brokerUser = User::factory()->create([
            'role' => 'institution',
            'institution_name' => 'CardinalStone Securities',
        ]);

        // 1. Generate API key
        $createRes = $this->actingAs($brokerUser, 'sanctum')
            ->postJson('/api/v1/institution/api-keys', [
                'name' => 'OMS Production',
            ]);

        $createRes->assertStatus(201);
        $plainKey = $createRes->json('data.plain_text_key');
        $keyId = $createRes->json('data.api_key.id');
        $this->assertStringStartsWith('irsh_live_', $plainKey);

        // 2. Use X-Api-Key header on B2B pre-trade guardrail (blocked stock)
        $this->withHeaders(['X-Api-Key' => $plainKey])
            ->getJson('/api/v1/b2b/stocks/ZENITHBANK/pre-trade-check?units=5000')
            ->assertStatus(200)
            ->assertJsonPath('data.order_allowed', false)
            ->assertJsonPath('data.guardrail_action', 'BLOCK')
            ->assertJsonPath('data.compliant_alternatives.0.symbol', 'JAIZBANK');

        // 3. Use X-Api-Key header on B2B pre-trade guardrail (halal stock)
        $this->withHeaders(['X-Api-Key' => $plainKey])
            ->getJson('/api/v1/b2b/stocks/DANGCEM/pre-trade-check?units=100')
            ->assertStatus(200)
            ->assertJsonPath('data.order_allowed', true)
            ->assertJsonPath('data.guardrail_action', 'APPROVE');

        // 4. Use Bearer irsh_live_... on B2B bulk screen
        $this->withHeaders(['Authorization' => "Bearer {$plainKey}"])
            ->postJson('/api/v1/b2b/portfolio/screen', [
                'holdings' => [
                    ['symbol' => 'DANGCEM', 'shares' => 100],
                    ['symbol' => 'ZENITHBANK', 'shares' => 500],
                ],
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.summary.compliant_count', 1)
            ->assertJsonPath('data.summary.non_compliant_count', 1);

        // 4b. Call B2B Factsheet JSON data endpoint
        $this->withHeaders(['X-Api-Key' => $plainKey])
            ->postJson('/api/v1/b2b/portfolio/factsheet-data', [
                'fund_name' => 'CardinalStone Ethical Growth',
                'ticker' => 'CSTONEETH',
                'nav_per_unit' => 100.00,
                'closing_price' => 112.00,
                'holdings' => [
                    ['symbol' => 'DANGCEM', 'shares' => 100],
                    ['symbol' => 'JAIZBANK', 'shares' => 5000],
                ],
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.identity.ticker', 'CSTONEETH')
            ->assertJsonPath('data.pricing.premium_to_nav_pct', 12)
            ->assertJsonPath('data.validation.weights_reconciled', true);

        // 5. Revoke key and confirm 401
        $this->actingAs($brokerUser, 'sanctum')
            ->deleteJson("/api/v1/institution/api-keys/{$keyId}")
            ->assertStatus(200);

        $this->withHeaders(['X-Api-Key' => $plainKey])
            ->getJson('/api/v1/b2b/stocks/DANGCEM/pre-trade-check')
            ->assertStatus(401);
    }

    public function test_institution_smart_upload_auto_detects_json_html_docx_and_raw_text(): void
    {
        $this->seedSampleEquities();

        $instUser = User::factory()->create([
            'role' => 'institution',
            'institution_name' => 'Chapel Hill Denham',
        ]);

        // 1. JSON file even with odd extension (.dat) — detected by magic content
        $jsonPayload = json_encode([
            'broker' => 'Chapel Hill OMS',
            'holdings' => [
                ['symbol' => 'DANGCEM', 'shares' => 1000],
                ['symbol' => 'JAIZBANK', 'shares' => 2500],
            ],
        ]);
        $jsonFile = UploadedFile::fake()->createWithContent('book_export.dat', $jsonPayload);

        $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $jsonFile])
            ->assertStatus(200)
            ->assertJsonPath('data.detected_format', 'json')
            ->assertJsonPath('data.summary.holdings_count', 2)
            ->assertJsonPath('data.summary.compliant_count', 2);

        // 2. HTML broker statement table
        $htmlContent = '<html><body><table><tr><th>Ticker</th><th>Units Held</th></tr><tr><td>DANGCEM</td><td>500</td></tr><tr><td>ZENITHBANK</td><td>2000</td></tr></table></body></html>';
        $htmlFile = UploadedFile::fake()->createWithContent('broker_statement.html', $htmlContent);

        $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $htmlFile])
            ->assertStatus(200)
            ->assertJsonPath('data.detected_format', 'html')
            ->assertJsonPath('data.summary.holdings_count', 2)
            ->assertJsonPath('data.summary.non_compliant_count', 1);

        // 3. Word .DOCX document with holdings table
        $docxTmp = tempnam(sys_get_temp_dir(), 'test_docx_') . '.docx';
        $zip = new \ZipArchive();
        $zip->open($docxTmp, \ZipArchive::CREATE | \ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>');
        $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Symbol</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Units</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>JAIZBANK</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>1200</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>');
        $zip->close();

        $docxUpload = new UploadedFile($docxTmp, 'mandate.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);
        $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $docxUpload])
            ->assertStatus(200)
            ->assertJsonPath('data.detected_format', 'docx')
            ->assertJsonPath('data.summary.holdings_count', 1);
        @unlink($docxTmp);

        // 4. Raw pasted blotter text
        $this->actingAs($instUser, 'sanctum')
            ->postJson('/api/v1/institution/screen-portfolio', [
                'raw_text' => "DANGCEM 10,000\nZENITHBANK 25,000",
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.detected_format', 'text')
            ->assertJsonPath('data.summary.holdings_count', 2)
            ->assertJsonPath('data.summary.non_compliant_count', 1);

        // 5. Smart Auto-Fill Factsheet Metadata
        $this->actingAs($instUser, 'sanctum')
            ->postJson('/api/v1/institution/smart-autofill', [
                'fund_name' => 'Chapel Hill Halal Growth',
                'holdings' => [
                    ['symbol' => 'DANGCEM', 'shares' => 10000],
                    ['symbol' => 'ZENITHBANK', 'shares' => 25000],
                ],
                'nav_per_unit' => 100.00,
            ])
            ->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    'autofill' => [
                        'ticker', 'factsheet_date', 'fund_size_ngn', 'units_in_issue',
                        'benchmark', 'risk_level', 'volatility_3y_pct', 'objective',
                        'commentary', 'investor_profile', 'purification_per_unit_input', 'zakat_per_unit_input',
                    ],
                    'filled_fields',
                ],
            ]);
    }

    public function test_institution_portfolio_auto_detects_fixed_income_equity_and_balanced_funds(): void
    {
        $this->seedSampleEquities();

        $instUser = User::factory()->create([
            'role' => 'institution',
            'institution_name' => 'Amanah Asset Management',
        ]);

        // 1. Fixed Income CSV (FGN Sukuk + Mudarabah + Murabaha + Non-Interest Cash)
        $fixedCsv = implode("\n", [
            'Symbol,Name,Asset Class,Shariah Contract,Market Value,Maturity',
            'FGN-SUKUK-2031,Federal Government Sukuk 2031,fixed_income,Sukuk Al-Ijarah,400000000,5 yr',
            'MUDARABAH-01,Mudarabah Bank Placement,fixed_income,Profit-Sharing,350000000,90 days',
            'MURABAHA-01,Murabaha Commodity Contract,fixed_income,Cost-Plus Trade,200000000,180 days',
            'WADIAH-CASH,Non-Interest Cash Reserve,cash,Wadiah,50000000,Call',
        ]);
        $fixedFile = UploadedFile::fake()->createWithContent('islamic_fixed_income.csv', $fixedCsv);

        $fixedRes = $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $fixedFile])
            ->assertStatus(200)
            ->assertJsonPath('data.fund_classification.type', 'fixed_income')
            ->assertJsonPath('data.summary.fund_type', 'fixed_income')
            ->assertJsonPath('data.summary.holdings_count', 4)
            ->assertJsonPath('data.summary.compliant_count', 4)
            ->assertJsonPath('data.summary.non_compliant_count', 0)
            ->assertJsonPath('data.recommended_factsheet_meta.mandate_type', 'Islamic Fixed Income Fund');

        $this->assertGreaterThanOrEqual(95.0, (float) $fixedRes->json('data.fund_classification.fixed_effective_pct'));

        // 2. Balanced Fund CSV (60% Sukuk/Mudarabah + 40% DANGCEM/JAIZBANK Equities)
        // DANGCEM price = 1469.90 => 1000 shares = 1,469,900 (~24.5%)
        // JAIZBANK price = 7.10 => 131000 shares = 930,100 (~15.5%) -> total equities = 2,400,000 (40%)
        // FGN Sukuk = 2,400,000 (40%) + Mudarabah = 1,200,000 (20%) -> total FI = 3,600,000 (60%)
        $balancedCsv = implode("\n", [
            'Symbol,Name,Shares,Market Value,Maturity',
            'FGN-SUKUK-2031,Federal Government Sukuk,1,2400000,5 yr',
            'MUDARABAH-90D,Mudarabah Placement,1,1200000,90 days',
            'DANGCEM,Dangote Cement PLC,1000,,Equity',
            'JAIZBANK,Jaiz Bank PLC,131000,,Equity',
        ]);
        $balancedFile = UploadedFile::fake()->createWithContent('amanah_balanced_60_40.csv', $balancedCsv);

        $balancedRes = $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $balancedFile])
            ->assertStatus(200)
            ->assertJsonPath('data.fund_classification.type', 'balanced')
            ->assertJsonPath('data.fund_classification.split_label', '60/40')
            ->assertJsonPath('data.summary.fund_type', 'balanced')
            ->assertJsonPath('data.summary.split_label', '60/40')
            ->assertJsonPath('data.recommended_factsheet_meta.mandate_type', 'Balanced Islamic Fund (60/40)');

        $this->assertEqualsWithDelta(60.0, (float) $balancedRes->json('data.fund_classification.fixed_effective_pct'), 0.2);
        $this->assertEqualsWithDelta(40.0, (float) $balancedRes->json('data.fund_classification.equity_pct'), 0.2);

        // Save balanced portfolio and verify factsheet_meta + summary_snapshot persist automatically
        $saveRes = $this->actingAs($instUser, 'sanctum')
            ->postJson('/api/v1/institution/portfolios', [
                'name' => 'Amanah Balanced Fund',
                'holdings_payload' => collect($balancedRes->json('data.holdings'))->map(fn ($h) => [
                    'symbol' => $h['symbol'],
                    'shares' => $h['shares'],
                    'avg_price' => $h['current_price'],
                    'market_value' => $h['market_value'],
                    'asset_class' => $h['asset_class'],
                    'shariah_contract' => $h['shariah_contract'],
                    'maturity' => $h['maturity'],
                    'label' => $h['name'],
                    'sector' => $h['sector'],
                ])->all(),
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.portfolio.summary_snapshot.fund_type', 'balanced')
            ->assertJsonPath('data.portfolio.summary_snapshot.split_label', '60/40')
            ->assertJsonPath('data.portfolio.factsheet_meta.fund_type', 'balanced')
            ->assertJsonPath('data.portfolio.factsheet_meta.mandate_type', 'Balanced Islamic Fund (60/40)');

        $this->assertNotEmpty($saveRes->json('data.portfolio.factsheet_meta.allocation_list'));

        // 3. Equity Fund CSV (DANGCEM + JAIZBANK only)
        $equityCsv = "Symbol,Shares\nDANGCEM,2000\nJAIZBANK,50000\n";
        $equityFile = UploadedFile::fake()->createWithContent('halal_equity.csv', $equityCsv);

        $this->actingAs($instUser, 'sanctum')
            ->post('/api/v1/institution/screen-portfolio', ['file' => $equityFile])
            ->assertStatus(200)
            ->assertJsonPath('data.fund_classification.type', 'equity')
            ->assertJsonPath('data.recommended_factsheet_meta.mandate_type', 'Screened Equity Mandate');
    }
}
