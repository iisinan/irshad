<?php

namespace App\Console\Commands;

use App\Mail\OfficialLaunchLiveEmail;
use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\UserUsage;
use App\Services\PushNotificationService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Throwable;

class RunLaunchGoLiveCommand extends Command
{
    protected $signature = 'irshad:go-live
                            {--dry-run : Preview transition and notification counts without making changes}
                            {--test-email= : Send a single preview go-live email to a test address}
                            {--skip-emails : Move users to Miftah without sending emails or notifications}
                            {--reset : Re-send go-live message even to users already marked as sent}
                            {--force : Execute without interactive confirmation}';

    protected $description = 'Transition early-access users to Miftah (Free) on launch day and send the official Go-Live upgrade guide.';

    private const PRESERVED_DEMO_EMAILS = [
        'apple.review@iirshad.com',
    ];

    private static function isSyntheticOrInternalEmail(string $email): bool
    {
        return ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || (bool) preg_match(
                '/@(example\.(com|org|net)|localhost|.*\.test|.*\.local|mailinator\.com|yopmail\.com|iirshad\.com)$/i',
                $email
            );
    }

    public function handle(PushNotificationService $push): int
    {
        $testEmail = $this->option('test-email');
        if ($testEmail) {
            if (! filter_var($testEmail, FILTER_VALIDATE_EMAIL)) {
                $this->error("Invalid --test-email address: {$testEmail}");
                return self::FAILURE;
            }

            $previewUser = User::where('email', $testEmail)->first()
                ?? new User(['name' => 'Irshad Investor', 'email' => $testEmail]);

            Mail::to($testEmail)->sendNow(new OfficialLaunchLiveEmail($previewUser));
            $this->info("Sent preview Go-Live email to {$testEmail}.");

            return self::SUCCESS;
        }

        $dryRun = (bool) $this->option('dry-run');
        $hasTrackingCol = Schema::hasColumn('users', 'go_live_email_sent_at');

        // Identify verified real paid Squad subscription IDs so users who already paid via checkout keep their tier
        $verifiedPaidSubIds = Subscription::query()
            ->where('gateway', 'squad')
            ->whereIn('status', ['active', 'canceled', 'past_due'])
            ->whereNotNull('last_transaction_ref')
            ->whereExists(function ($q) {
                $q->select(DB::raw(1))
                    ->from('payment_transactions')
                    ->whereColumn('payment_transactions.transaction_ref', 'subscriptions.last_transaction_ref')
                    ->where('payment_transactions.status', 'success');
            })
            ->pluck('id')
            ->all();

        $subsToExpireQuery = Subscription::query()
            ->whereIn('status', ['active', 'canceled', 'past_due'])
            ->whereHas('user', fn ($q) => $q->where('role', 'user')->whereNotIn('email', self::PRESERVED_DEMO_EMAILS))
            ->when(! empty($verifiedPaidSubIds), fn ($q) => $q->whereNotIn('id', $verifiedPaidSubIds));

        $subsToExpireCount = (clone $subsToExpireQuery)->count();

        $usersToUpdatePlanCount = User::query()
            ->where('role', 'user')
            ->whereNotIn('email', self::PRESERVED_DEMO_EMAILS)
            ->where('plan', '!=', 'free')
            ->whereDoesntHave('subscriptions', fn ($q) => $q->whereIn('id', $verifiedPaidSubIds ?: [-1]))
            ->count();

        $notifyQuery = User::query()
            ->where('role', 'user')
            ->whereNotIn('email', self::PRESERVED_DEMO_EMAILS)
            ->whereNotNull('email')
            ->where('email', '!=', '')
            ->when(! empty($verifiedPaidSubIds), fn ($q) => $q->whereDoesntHave('subscriptions', fn ($sq) => $sq->whereIn('id', $verifiedPaidSubIds)));

        if ($hasTrackingCol && ! $this->option('reset')) {
            $notifyQuery->whereNull('go_live_email_sent_at');
        }

        $pendingNotifyCount = (clone $notifyQuery)->count();

        $this->info("Complimentary/beta subscriptions to expire: {$subsToExpireCount}");
        $this->info("User plan flags to reset to Miftah (free): {$usersToUpdatePlanCount}");
        $this->info("Users pending Go-Live message: {$pendingNotifyCount}");

        if ($dryRun) {
            $this->comment('Dry run enabled — no database updates or emails were executed.');
            return self::SUCCESS;
        }

        if ($subsToExpireCount === 0 && $usersToUpdatePlanCount === 0 && ($this->option('skip-emails') || $pendingNotifyCount === 0)) {
            $this->info('Go-Live transition already completed; nothing pending.');
            return self::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm('Proceed with moving users to Miftah and sending Go-Live launch messages?')) {
            $this->warn('Aborted.');
            return self::SUCCESS;
        }

        $now = now();
        $transitionedUsers = [];

        if ($subsToExpireCount > 0 || $usersToUpdatePlanCount > 0) {
            DB::transaction(function () use ($subsToExpireQuery, $verifiedPaidSubIds, $now, &$transitionedUsers) {
                $transitionedUsers = (clone $subsToExpireQuery)->pluck('user_id')->unique()->values()->all();

                (clone $subsToExpireQuery)->update([
                    'status'         => 'expired',
                    'auto_renew'     => false,
                    'squad_token_id' => null,
                    'ends_at'        => $now,
                    'updated_at'     => $now,
                ]);

                User::query()
                    ->where('role', 'user')
                    ->whereNotIn('email', self::PRESERVED_DEMO_EMAILS)
                    ->where('plan', '!=', 'free')
                    ->when(! empty($verifiedPaidSubIds), fn ($q) => $q->whereDoesntHave('subscriptions', fn ($sq) => $sq->whereIn('id', $verifiedPaidSubIds)))
                    ->update(['plan' => 'free', 'updated_at' => $now]);

                if (! empty($transitionedUsers) && Schema::hasTable('user_usages')) {
                    $nextMonthReset = $now->copy()->startOfMonth()->addMonth();
                    UserUsage::whereIn('user_id', $transitionedUsers)
                        ->where(function ($q) {
                            $q->whereIn('feature', ['stock_screens_per_month', 'purifications_per_month'])
                                ->orWhere('feature', 'like', 'stock_screen:%');
                        })
                        ->update([
                            'used_count' => 0,
                            'reset_at'   => $nextMonthReset,
                            'updated_at' => $now,
                        ]);
                }
            });

            $this->info('Moved ' . count($transitionedUsers) . ' subscriber account(s) to Miftah (Free) with fresh monthly limits.');
        }

        if ($this->option('skip-emails')) {
            return self::SUCCESS;
        }

        $sent = 0;
        $notified = 0;
        $skipped = 0;
        $failed = 0;
        $withNotifications = Schema::hasTable('user_notifications');

        $notifyQuery->orderBy('id')->chunkById(50, function ($users) use ($hasTrackingCol, $withNotifications, $push, $now, &$sent, &$notified, &$skipped, &$failed) {
            foreach ($users as $user) {
                $email = trim((string) $user->email);

                if ($withNotifications) {
                    try {
                        $title = 'Irshad is Officially Live!';
                        $body = 'Welcome to our official launch! Your account is now on Miftah (Free). Upgrade anytime to Rawdha or Noor on iirshad.com/pricing to unlock higher limits, alerts, purification, and Zakat tools.';
                        UserNotification::notify($user->id, $title, $body, [
                            'icon'         => '🎉',
                            'category'     => 'billing',
                            'action_url'   => '/pricing',
                            'action_label' => 'Upgrade Plan',
                        ]);
                        if (! empty($user->fcm_token)) {
                            $push->sendToUser($user, $title, $body, ['type' => 'official_go_live']);
                        }
                        $notified++;
                    } catch (Throwable $e) {
                        Log::warning("Go-Live in-app notification failed for user #{$user->id}: {$e->getMessage()}");
                    }
                }

                if (self::isSyntheticOrInternalEmail($email)) {
                    if ($hasTrackingCol) {
                        $user->forceFill(['go_live_email_sent_at' => $now])->saveQuietly();
                    }
                    $skipped++;
                    continue;
                }

                try {
                    Mail::to($email)->sendNow(new OfficialLaunchLiveEmail($user));
                    if ($hasTrackingCol) {
                        $user->forceFill(['go_live_email_sent_at' => $now])->saveQuietly();
                    }
                    $sent++;

                    if (config('queue.default') === 'sync') {
                        usleep(100000);
                    }
                } catch (Throwable $e) {
                    $failed++;
                    Log::warning('Go-Live email failed', [
                        'user_id' => $user->id,
                        'email'   => $email,
                        'error'   => $e->getMessage(),
                    ]);
                }
            }
        });

        $this->info("Go-Live messaging complete: {$sent} emailed, {$notified} notified, {$skipped} synthetic/internal skipped, {$failed} failed.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
