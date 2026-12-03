<?php

namespace App\Services;

use App\Mail\AdminBroadcastEmail;
use App\Models\AdminEmailCampaign;
use App\Models\Basket;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Throwable;

class AdminEmailService
{
    public const AUDIENCES = [
        'all' => 'All Investors',
        'all_accounts' => 'All Registered Accounts',
        'miftah' => 'Miftah (Free Plan)',
        'rawdha' => 'Rawdha (Pro Plan)',
        'noor' => 'Noor (Max Plan)',
        'rawdha_noor' => 'Rawdha & Noor (Paid Plans)',
        'institution' => 'Institutional Accounts',
        'verified' => 'Email-Verified Investors',
        'unverified' => 'Unverified Investors',
        'admins' => 'Admins & Scholars',
        'custom' => 'Specific Email Addresses',
    ];

    public static function isSyntheticEmail(string $email): bool
    {
        return ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || (bool) preg_match(
                '/@(example\.(com|org|net)|localhost|.*\.test|.*\.local|mailinator\.com|yopmail\.com)$/i',
                $email
            );
    }

    public function buildAudienceQuery(string $group): Builder
    {
        $query = User::query()
            ->whereNotNull('email')
            ->where('email', '!=', '');

        $applyActiveSlugs = function (Builder $builder, array $slugs): void {
            $builder->whereHas('activeSubscription', function (Builder $subQ) use ($slugs) {
                $subQ->whereHas('plan', fn (Builder $planQ) => $planQ->whereIn('slug', $slugs));
            });
        };

        return match ($group) {
            'all' => $query->where('role', 'user'),
            'all_accounts' => $query,
            'miftah' => $query->where('role', 'user')
                ->whereDoesntHave('activeSubscription', function (Builder $subQ) {
                    $subQ->whereHas('plan', fn (Builder $planQ) => $planQ->whereIn('slug', ['pro', 'max']));
                }),
            'rawdha' => tap($query->where('role', 'user'), fn (Builder $q) => $applyActiveSlugs($q, ['pro'])),
            'noor' => tap($query->where('role', 'user'), fn (Builder $q) => $applyActiveSlugs($q, ['max'])),
            'rawdha_noor' => tap($query->where('role', 'user'), fn (Builder $q) => $applyActiveSlugs($q, ['pro', 'max'])),
            'institution' => $query->where('role', 'institution'),
            'verified' => $query->where('role', 'user')->whereNotNull('email_verified_at'),
            'unverified' => $query->where('role', 'user')->whereNull('email_verified_at'),
            'admins' => $query->whereIn('role', ['admin', 'scholar']),
            default => $query->whereRaw('1 = 0'),
        };
    }

    public function getAudienceSummaries(): array
    {
        $summaries = [];
        foreach (self::AUDIENCES as $key => $label) {
            if ($key === 'custom') {
                $summaries[] = [
                    'key' => $key,
                    'label' => $label,
                    'count' => null,
                ];
                continue;
            }

            $summaries[] = [
                'key' => $key,
                'label' => $label,
                'count' => $this->buildAudienceQuery($key)->count(),
            ];
        }

        return $summaries;
    }

    /**
     * Resolve deduplicated recipient User instances for a target group or explicit email list.
     *
     * @return Collection<int, User>
     */
    public function resolveRecipients(string $group, array $customEmails = []): Collection
    {
        if ($group === 'custom') {
            $normalized = collect($customEmails)
                ->map(fn ($email) => strtolower(trim((string) $email)))
                ->filter(fn ($email) => $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL))
                ->unique()
                ->values();

            $existingByEmail = User::query()
                ->whereIn(\Illuminate\Support\Facades\DB::raw('LOWER(email)'), $normalized->all())
                ->get()
                ->keyBy(fn (User $u) => strtolower(trim((string) $u->email)));

            return $normalized->map(function (string $email) use ($existingByEmail) {
                return $existingByEmail->get($email) ?? new User([
                    'name' => 'Investor',
                    'email' => $email,
                ]);
            });
        }

        return $this->buildAudienceQuery($group)
            ->orderBy('id')
            ->get()
            ->unique(fn (User $u) => strtolower(trim((string) $u->email)))
            ->values();
    }

    public function sendTest(
        string $testEmail,
        string $subject,
        string $body,
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
        ?Basket $basket = null
    ): void {
        $previewUser = User::where('email', $testEmail)->first()
            ?? new User(['name' => 'Irshad Investor', 'email' => $testEmail]);

        Mail::to($testEmail)->sendNow(new AdminBroadcastEmail(
            $previewUser,
            $subject,
            $body,
            $ctaLabel,
            $ctaUrl,
            $basket
        ));
    }

    public function dispatchBroadcast(
        User $admin,
        string $group,
        string $subject,
        string $body,
        array $customEmails = [],
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
        bool $alsoNotifyInApp = false,
        ?Basket $basket = null
    ): AdminEmailCampaign {
        if (function_exists('set_time_limit')) {
            @set_time_limit(300);
        }

        $recipients = $this->resolveRecipients($group, $customEmails);
        $sent = 0;
        $skipped = 0;
        $failed = 0;

        $canNotifyInApp = $alsoNotifyInApp && Schema::hasTable('user_notifications');
        $resolvedActionUrl = ! empty($ctaUrl)
            ? trim($ctaUrl)
            : ($basket ? '/portfolio#baskets' : '/portfolio');
        $resolvedActionLabel = ! empty($ctaLabel)
            ? trim($ctaLabel)
            : ($basket ? 'View Basket' : 'Open Irshad');

        foreach ($recipients as $recipient) {
            $email = trim((string) $recipient->email);
            if ($group !== 'custom' && self::isSyntheticEmail($email)) {
                $skipped++;
                continue;
            }

            if ($group !== 'custom') {
                $prefs = is_array($recipient->preferences) ? $recipient->preferences : [];
                if (! empty($prefs['email_bounced']) || ! empty($prefs['email_unsubscribed'])) {
                    $skipped++;
                    continue;
                }
            }

            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $skipped++;
                continue;
            }

            try {
                Mail::to($email)->sendNow(new AdminBroadcastEmail(
                    $recipient,
                    $subject,
                    $body,
                    $ctaLabel,
                    $ctaUrl,
                    $basket
                ));

                if ($canNotifyInApp && $recipient->id) {
                    $excerpt = mb_strimwidth(trim(preg_replace('/\s+/', ' ', $body)), 0, 220, '...');
                    UserNotification::notify($recipient->id, $subject, $excerpt, [
                        'icon' => $basket ? '🧺' : '✉️',
                        'category' => 'system',
                        'action_url' => $resolvedActionUrl,
                        'action_label' => $resolvedActionLabel,
                    ]);
                }

                $sent++;

                if (config('queue.default') === 'sync' && ! app()->runningUnitTests()) {
                    usleep(50000);
                }
            } catch (Throwable $e) {
                $failed++;
                Log::warning('Admin broadcast email failed', [
                    'admin_id' => $admin->id,
                    'recipient_id' => $recipient->id,
                    'email' => $email,
                    'group' => $group,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $status = $sent === 0 && $failed > 0
            ? 'failed'
            : ($failed > 0 ? 'partial' : 'sent');

        return AdminEmailCampaign::create([
            'admin_id' => $admin->id,
            'basket_id' => $basket?->id,
            'subject' => $subject,
            'body' => $body,
            'recipient_group' => $group,
            'custom_emails' => $group === 'custom' ? array_values($customEmails) : null,
            'cta_label' => $ctaLabel ?: null,
            'cta_url' => $ctaUrl ?: null,
            'also_notify_in_app' => $alsoNotifyInApp,
            'recipient_count' => $recipients->count(),
            'sent_count' => $sent,
            'skipped_count' => $skipped,
            'failed_count' => $failed,
            'status' => $status,
        ]);
    }
}
