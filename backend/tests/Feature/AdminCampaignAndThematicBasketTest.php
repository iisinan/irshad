<?php

namespace Tests\Feature;

use App\Mail\AdminBroadcastEmail;
use App\Models\AdminEmailCampaign;
use App\Models\Basket;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserNotification;
use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCampaignAndThematicBasketTest extends TestCase
{
    use RefreshDatabase;

    private Plan $freePlan;
    private Plan $proPlan;
    private Plan $maxPlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(PlanSeeder::class);
        $this->freePlan = Plan::where('slug', 'free')->firstOrFail();
        $this->proPlan = Plan::where('slug', 'pro')->firstOrFail();
        $this->maxPlan = Plan::where('slug', 'max')->firstOrFail();
    }

    private function assignPlan(User $user, Plan $plan): void
    {
        Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'billing_cycle' => 'quarterly',
            'status' => 'active',
            'auto_renew' => true,
            'renews_at' => now()->addMonths(3),
            'ends_at' => now()->addMonths(3),
        ]);
    }

    public function test_non_admin_cannot_access_campaign_or_thematic_basket_endpoints(): void
    {
        $user = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/admin/campaigns/audiences')->assertStatus(403);
        $this->postJson('/api/v1/admin/campaigns/send', [
            'subject' => 'Hi',
            'body' => 'Message',
            'recipient_group' => 'all',
        ])->assertStatus(403);

        $this->getJson('/api/v1/admin/baskets')->assertStatus(403);
        $this->postJson('/api/v1/admin/baskets', [
            'name' => 'Forbidden',
            'symbols' => ['MTNN'],
        ])->assertStatus(403);
    }

    public function test_admin_can_send_email_broadcasts_to_tier_groups_and_all_users(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin', 'email' => 'admin@realmail.org', 'email_verified_at' => now()]);
        $miftah = User::factory()->create(['role' => 'user', 'email' => 'miftah@gmail.com', 'email_verified_at' => now()]);
        $rawdha = User::factory()->create(['role' => 'user', 'email' => 'rawdha@gmail.com', 'email_verified_at' => now()]);
        $noor = User::factory()->create(['role' => 'user', 'email' => 'noor@gmail.com', 'email_verified_at' => now()]);
        $bounced = User::factory()->create([
            'role' => 'user',
            'email' => 'bounced@gmail.com',
            'email_verified_at' => now(),
            'preferences' => ['email_bounced' => true],
        ]);
        $synthetic = User::factory()->create(['role' => 'user', 'email' => 'fakeuser@example.com', 'email_verified_at' => now()]);
        $institution = User::factory()->create(['role' => 'institution', 'email' => 'desk@fund.com', 'email_verified_at' => now()]);

        $this->assignPlan($rawdha, $this->proPlan);
        $this->assignPlan($noor, $this->maxPlan);

        Sanctum::actingAs($admin);

        // Verify audience summary counts
        $audiencesRes = $this->getJson('/api/v1/admin/campaigns/audiences')->assertOk();
        $audiences = collect($audiencesRes->json('data.audiences'))->keyBy('key');

        $this->assertSame(3, $audiences['miftah']['count']); // miftah + bounced + synthetic
        $this->assertSame(1, $audiences['rawdha']['count']);
        $this->assertSame(1, $audiences['noor']['count']);
        $this->assertSame(2, $audiences['rawdha_noor']['count']);
        $this->assertSame(5, $audiences['all']['count']);
        $this->assertSame(1, $audiences['institution']['count']);

        // Send to Rawdha group only
        $this->postJson('/api/v1/admin/campaigns/send', [
            'subject' => 'Rawdha Exclusive Update',
            'body' => "Here is your Rawdha briefing.\nCheck your baskets today.",
            'recipient_group' => 'rawdha',
            'also_notify_in_app' => true,
        ])->assertOk()
          ->assertJsonPath('data.sent_count', 1)
          ->assertJsonPath('data.recipient_count', 1);

        Mail::assertSent(AdminBroadcastEmail::class, 1);
        Mail::assertSent(AdminBroadcastEmail::class, fn ($mail) => $mail->hasTo('rawdha@gmail.com'));
        Mail::assertNotSent(AdminBroadcastEmail::class, fn ($mail) => $mail->hasTo('miftah@gmail.com'));
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $rawdha->id,
            'title' => 'Rawdha Exclusive Update',
        ]);

        // Send to All Investors -> sends to miftah, rawdha, noor; skips @example.com & bounced; excludes institution/admin
        $this->postJson('/api/v1/admin/campaigns/send', [
            'subject' => 'Monthly Market Dispatch',
            'body' => 'Assalamu alaykum investors.',
            'recipient_group' => 'all',
        ])->assertOk()
          ->assertJsonPath('data.sent_count', 3)
          ->assertJsonPath('data.skipped_count', 2);

        $this->assertDatabaseCount('admin_email_campaigns', 2);
        $this->assertSame(1, AdminEmailCampaign::where('recipient_group', 'rawdha')->count());
        $this->assertSame(0, UserNotification::where('user_id', $institution->id)->count());
    }

    public function test_admin_can_create_thematic_basket_enforce_plan_access_and_attach_email(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin', 'email' => 'admin@realmail.org', 'email_verified_at' => now()]);
        $miftah = User::factory()->create(['role' => 'user', 'email' => 'miftah@gmail.com', 'email_verified_at' => now()]);
        $rawdha = User::factory()->create(['role' => 'user', 'email' => 'rawdha@gmail.com', 'email_verified_at' => now()]);
        $noor = User::factory()->create(['role' => 'user', 'email' => 'noor@gmail.com', 'email_verified_at' => now()]);

        $this->assignPlan($rawdha, $this->proPlan);
        $this->assignPlan($noor, $this->maxPlan);

        Sanctum::actingAs($admin);

        // 1. Admin creates a Rawdha & Noor (pro) thematic basket
        $proBasketRes = $this->postJson('/api/v1/admin/baskets', [
            'name' => 'Irshad Halal Banking Free',
            'tagline' => 'Zero-interest leaders',
            'category' => 'Halal Finance',
            'risk_level' => 'Moderate',
            'rebalance_frequency' => 'Quarterly',
            'min_tier' => 'pro',
            'symbols' => ['jaizbank', 'MTNN', 'JAIZBANK'],
            'is_active' => true,
        ])->assertStatus(201);

        $proBasketId = $proBasketRes->json('data.id');
        $this->assertSame(['JAIZBANK', 'MTNN'], $proBasketRes->json('data.symbols'));
        $this->assertNull($proBasketRes->json('data.user_id'));

        // 2. Admin creates a Noor-exclusive (max) thematic basket
        $maxBasketRes = $this->postJson('/api/v1/admin/baskets', [
            'name' => 'Noor Alpha Industrial',
            'category' => 'Industrial',
            'min_tier' => 'max',
            'symbols' => ['DANGCEM', 'BUAFOODS'],
            'is_active' => true,
        ])->assertStatus(201);
        $maxBasketId = $maxBasketRes->json('data.id');

        // 3. Attach email announcement for the new basket to Rawdha & Noor users
        $this->postJson("/api/v1/admin/baskets/{$proBasketId}/email", [
            'subject' => 'New Basket Live: Irshad Halal Banking Free',
            'body' => 'We just launched a new curated basket for eligible members.',
            'recipient_group' => 'rawdha_noor',
            'also_notify_in_app' => true,
        ])->assertOk()
          ->assertJsonPath('data.basket_id', $proBasketId)
          ->assertJsonPath('data.sent_count', 2);

        Mail::assertSent(AdminBroadcastEmail::class, fn ($mail) => $mail->hasTo('rawdha@gmail.com') && $mail->basket?->id === $proBasketId);
        Mail::assertSent(AdminBroadcastEmail::class, fn ($mail) => $mail->hasTo('noor@gmail.com') && $mail->basket?->id === $proBasketId);
        Mail::assertNotSent(AdminBroadcastEmail::class, fn ($mail) => $mail->hasTo('miftah@gmail.com'));

        $rendered = (new AdminBroadcastEmail(
            $rawdha,
            'New Basket Live: Irshad Halal Banking Free',
            'We just launched a new curated basket for eligible members.',
            'Explore Thematic Baskets',
            '/portfolio#baskets',
            Basket::findOrFail($proBasketId)
        ))->render();
        $this->assertStringContainsString('2 AAOIFI-Screened NGX Equities', $rendered);
        $this->assertStringContainsString('https://iirshad.com/portfolio#baskets', $rendered);
        $this->assertStringNotContainsString('JAIZBANK', $rendered);
        $this->assertStringNotContainsString('MTNN', $rendered);

        // 4. Plan access checks:
        // Miftah sees both locked
        Sanctum::actingAs($miftah);
        $miftahIndex = $this->getJson('/api/v1/stocks/baskets')->assertOk();
        $this->assertTrue($miftahIndex->json('data.0.is_locked'));
        $this->assertTrue($miftahIndex->json('data.1.is_locked'));
        $this->getJson("/api/v1/stocks/baskets/{$proBasketId}")->assertStatus(403);

        // Rawdha sees pro basket unlocked, max basket locked
        Sanctum::actingAs($rawdha);
        $rawdhaIndex = $this->getJson('/api/v1/stocks/baskets')->assertOk();
        $this->assertFalse($rawdhaIndex->json('data.0.is_locked'));
        $this->assertTrue($rawdhaIndex->json('data.1.is_locked'));
        $this->assertSame('max', $rawdhaIndex->json('data.1.required_tier'));
        $this->getJson("/api/v1/stocks/baskets/{$proBasketId}")->assertOk();
        $this->getJson("/api/v1/stocks/baskets/{$maxBasketId}")->assertStatus(403);

        // Noor sees both unlocked
        Sanctum::actingAs($noor);
        $noorIndex = $this->getJson('/api/v1/stocks/baskets')->assertOk();
        $this->assertFalse($noorIndex->json('data.0.is_locked'));
        $this->assertFalse($noorIndex->json('data.1.is_locked'));
        $this->getJson("/api/v1/stocks/baskets/{$maxBasketId}")->assertOk();

        // Admin can delete curated basket cleanly
        Sanctum::actingAs($admin);
        $this->deleteJson("/api/v1/admin/baskets/{$maxBasketId}")->assertOk();
        $this->assertDatabaseMissing('baskets', ['id' => $maxBasketId]);
    }
}
