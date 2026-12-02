<?php

namespace App\Http\Controllers;

use App\Models\AdminEmailCampaign;
use App\Models\Basket;
use App\Services\AdminEmailService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCampaignController extends Controller
{
    use ApiResponder;

    public function audiences(AdminEmailService $emailService): JsonResponse
    {
        $campaigns = AdminEmailCampaign::with(['admin:id,name,email', 'basket:id,name'])
            ->latest()
            ->limit(30)
            ->get();

        return $this->success([
            'audiences' => $emailService->getAudienceSummaries(),
            'campaigns' => $campaigns,
        ]);
    }

    public function send(Request $request, AdminEmailService $emailService): JsonResponse
    {
        $validated = $request->validate([
            'subject' => 'required|string|max:180',
            'body' => 'required|string|max:15000',
            'recipient_group' => ['required', 'string', Rule::in(array_keys(AdminEmailService::AUDIENCES))],
            'custom_emails' => 'nullable|required_if:recipient_group,custom',
            'cta_label' => 'nullable|string|max:80',
            'cta_url' => 'nullable|string|max:500',
            'basket_id' => 'nullable|integer|exists:baskets,id',
            'also_notify_in_app' => 'nullable|boolean',
        ]);

        $customEmails = $this->parseCustomEmails($validated['custom_emails'] ?? null);
        if ($validated['recipient_group'] === 'custom' && empty($customEmails)) {
            return $this->error('Please provide at least one valid email address.', 422);
        }

        $basket = ! empty($validated['basket_id'])
            ? Basket::whereNull('user_id')->find($validated['basket_id'])
            : null;

        $campaign = $emailService->dispatchBroadcast(
            $request->user(),
            $validated['recipient_group'],
            $validated['subject'],
            $validated['body'],
            $customEmails,
            $validated['cta_label'] ?? null,
            $validated['cta_url'] ?? null,
            (bool) ($validated['also_notify_in_app'] ?? false),
            $basket
        );

        $campaign->load(['admin:id,name,email', 'basket:id,name']);

        return $this->success(
            $campaign,
            "Campaign processed: {$campaign->sent_count} sent, {$campaign->skipped_count} skipped, {$campaign->failed_count} failed."
        );
    }

    public function sendTest(Request $request, AdminEmailService $emailService): JsonResponse
    {
        $validated = $request->validate([
            'test_email' => 'required|email|max:255',
            'subject' => 'required|string|max:180',
            'body' => 'required|string|max:15000',
            'cta_label' => 'nullable|string|max:80',
            'cta_url' => 'nullable|string|max:500',
            'basket_id' => 'nullable|integer|exists:baskets,id',
        ]);

        $basket = ! empty($validated['basket_id'])
            ? Basket::whereNull('user_id')->find($validated['basket_id'])
            : null;

        $emailService->sendTest(
            $validated['test_email'],
            '[Test] ' . $validated['subject'],
            $validated['body'],
            $validated['cta_label'] ?? null,
            $validated['cta_url'] ?? null,
            $basket
        );

        return $this->success(null, "Preview email sent to {$validated['test_email']}.");
    }

    private function parseCustomEmails(mixed $raw): array
    {
        if (is_array($raw)) {
            return collect($raw)
                ->map(fn ($v) => trim((string) $v))
                ->filter()
                ->values()
                ->all();
        }

        if (is_string($raw)) {
            $parts = preg_split('/[\s,;]+/', $raw, -1, PREG_SPLIT_NO_EMPTY);
            return collect($parts ?: [])
                ->map(fn ($v) => trim((string) $v))
                ->filter()
                ->values()
                ->all();
        }

        return [];
    }
}
