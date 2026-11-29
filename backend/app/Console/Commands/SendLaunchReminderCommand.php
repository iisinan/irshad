<?php

namespace App\Console\Commands;

use App\Mail\LaunchReminderEmail;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\PushNotificationService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Throwable;

class SendLaunchReminderCommand extends Command
{
    protected $signature = 'irshad:send-launch-reminder
                            {--dry-run : Preview target user counts without sending}
                            {--test-email= : Send a single preview reminder email to a test address}
                            {--verified-only : Only email users with verified email addresses}
                            {--reset : Include users who already received the launch reminder}
                            {--skip-notifications : Only send email without creating in-app notifications}
                            {--force : Send without interactive confirmation}';

    protected $description = 'Send the final December 1st launch reminder (email + notification) to all Irshad users.';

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
                ?? new User(['name' => 'Irshad Early Supporter', 'email' => $testEmail]);

            Mail::to($testEmail)->sendNow(new LaunchReminderEmail($previewUser));
            $this->info("Sent preview launch reminder email to {$testEmail}.");

            return self::SUCCESS;
        }

        $hasTrackingCol = Schema::hasColumn('users', 'launch_reminder_sent_at');

        $query = User::query()
            ->whereNotNull('email')
            ->where('email', '!=', '');

        if ($this->option('verified-only')) {
            $query->whereNotNull('email_verified_at');
        }

        if ($hasTrackingCol && ! $this->option('reset')) {
            $query->whereNull('launch_reminder_sent_at');
        }

        $totalRows = (clone $query)->count();
        $sendableCount = 0;
        $skipCount = 0;
        (clone $query)->select(['id', 'email'])->chunkById(100, function ($users) use (&$sendableCount, &$skipCount) {
            foreach ($users as $u) {
                if (self::isSyntheticOrInternalEmail(trim((string) $u->email))) {
                    $skipCount++;
                } else {
                    $sendableCount++;
                }
            }
        });

        $this->info('Mailer: ' . config('mail.default') . ' | From: ' . config('mail.from.address'));
        $this->info("Eligible records: {$totalRows} ({$sendableCount} deliverable emails, {$skipCount} synthetic/internal skipped)");

        if ($this->option('dry-run')) {
            $this->comment('Dry run enabled — no emails or notifications were sent.');
            return self::SUCCESS;
        }

        if ($totalRows === 0) {
            $this->info('No pending users to remind.');
            return self::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm("Send December 1st launch reminder to {$sendableCount} user(s) now?")) {
            $this->warn('Aborted.');
            return self::SUCCESS;
        }

        $sent = 0;
        $skipped = 0;
        $failed = 0;
        $notified = 0;
        $withNotifications = ! $this->option('skip-notifications') && Schema::hasTable('user_notifications');

        $query->orderBy('id')->chunkById(50, function ($users) use ($hasTrackingCol, $withNotifications, $push, &$sent, &$skipped, &$failed, &$notified) {
            foreach ($users as $user) {
                $email = trim((string) $user->email);
                if (self::isSyntheticOrInternalEmail($email)) {
                    $skipped++;
                    continue;
                }

                try {
                    Mail::to($email)->sendNow(new LaunchReminderEmail($user));

                    if ($withNotifications) {
                        $title = 'Going Live December 1st!';
                        $body = 'Irshad officially launches on Tuesday, Dec 1, 2026. All accounts will transition to Miftah (Free), with Rawdha & Noor promo plans ready on Pricing.';
                        UserNotification::notify($user->id, $title, $body, [
                            'icon'         => '🚀',
                            'category'     => 'system',
                            'action_url'   => '/pricing',
                            'action_label' => 'View Launch Plans',
                        ]);
                        if (! empty($user->fcm_token)) {
                            $push->sendToUser($user, $title, $body, ['type' => 'launch_reminder']);
                        }
                        $notified++;
                    }

                    if ($hasTrackingCol) {
                        $user->forceFill(['launch_reminder_sent_at' => now()])->saveQuietly();
                    }
                    $sent++;

                    if (config('queue.default') === 'sync') {
                        usleep(100000);
                    }
                } catch (Throwable $e) {
                    $failed++;
                    Log::warning('Launch reminder email failed', [
                        'user_id' => $user->id,
                        'email'   => $email,
                        'error'   => $e->getMessage(),
                    ]);
                }
            }
        });

        $this->info("Launch reminder run complete: {$sent} emailed, {$notified} notified, {$skipped} skipped, {$failed} failed.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
