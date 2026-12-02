<?php

namespace App\Http\Controllers;

use App\Models\Basket;
use App\Services\AdminEmailService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminBasketController extends Controller
{
    use ApiResponder;

    public function index(): JsonResponse
    {
        $baskets = Basket::whereNull('user_id')
            ->orderByDesc('id')
            ->get()
            ->map(function (Basket $basket) {
                $data = $basket->toArray();
                $rawSymbols = is_array($basket->symbols)
                    ? $basket->symbols
                    : (json_decode((string) $basket->symbols, true) ?: []);
                $data['stock_count'] = count($rawSymbols);
                $data['symbols'] = $rawSymbols;
                $data['min_tier'] = $basket->min_tier ?? 'pro';
                return $data;
            });

        return $this->success($baskets);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'tagline' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:5000',
            'category' => 'nullable|string|max:100',
            'risk_level' => 'nullable|string|max:50',
            'rebalance_frequency' => 'nullable|string|max:50',
            'min_tier' => 'nullable|string|in:pro,max',
            'symbols' => 'required|array|min:1',
            'symbols.*' => 'required|string|max:30',
            'is_active' => 'nullable|boolean',
        ]);

        $symbols = array_values(array_unique(array_filter(array_map(
            fn ($s) => strtoupper(trim((string) $s)),
            $validated['symbols']
        ))));

        if (empty($symbols)) {
            return $this->error('Please include at least one valid stock ticker.', 422);
        }

        $basket = Basket::create([
            'user_id' => null,
            'name' => trim($validated['name']),
            'tagline' => ! empty($validated['tagline']) ? trim($validated['tagline']) : null,
            'description' => $validated['description'] ?? null,
            'category' => ! empty($validated['category']) ? trim($validated['category']) : 'Thematic',
            'risk_level' => ! empty($validated['risk_level']) ? trim($validated['risk_level']) : 'Moderate',
            'rebalance_frequency' => ! empty($validated['rebalance_frequency']) ? trim($validated['rebalance_frequency']) : 'Quarterly',
            'min_tier' => $validated['min_tier'] ?? 'pro',
            'symbols' => $symbols,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
        ]);

        return $this->success($basket, 'Irshad Thematic Basket created successfully.', 201);
    }

    public function update(Request $request, Basket $basket): JsonResponse
    {
        if ($basket->user_id !== null) {
            return $this->error('Only curated Irshad Thematic baskets can be managed here.', 403);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'tagline' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:5000',
            'category' => 'nullable|string|max:100',
            'risk_level' => 'nullable|string|max:50',
            'rebalance_frequency' => 'nullable|string|max:50',
            'min_tier' => 'nullable|string|in:pro,max',
            'symbols' => 'sometimes|required|array|min:1',
            'symbols.*' => 'required|string|max:30',
            'is_active' => 'nullable|boolean',
        ]);

        if (isset($validated['symbols'])) {
            $symbols = array_values(array_unique(array_filter(array_map(
                fn ($s) => strtoupper(trim((string) $s)),
                $validated['symbols']
            ))));
            if (empty($symbols)) {
                return $this->error('Please include at least one valid stock ticker.', 422);
            }
            $validated['symbols'] = $symbols;
        }

        $basket->update($validated);

        return $this->success($basket->fresh(), 'Irshad Thematic Basket updated successfully.');
    }

    public function destroy(Basket $basket): JsonResponse
    {
        if ($basket->user_id !== null) {
            return $this->error('Only curated Irshad Thematic baskets can be deleted here.', 403);
        }

        $basket->delete();

        return $this->success(null, 'Irshad Thematic Basket deleted successfully.');
    }

    public function sendEmail(Request $request, Basket $basket, AdminEmailService $emailService): JsonResponse
    {
        if ($basket->user_id !== null) {
            return $this->error('Only curated Irshad Thematic baskets can trigger announcement emails.', 403);
        }

        $validated = $request->validate([
            'subject' => 'required|string|max:180',
            'body' => 'required|string|max:15000',
            'recipient_group' => ['required', 'string', Rule::in(array_keys(AdminEmailService::AUDIENCES))],
            'custom_emails' => 'nullable|required_if:recipient_group,custom',
            'cta_label' => 'nullable|string|max:80',
            'cta_url' => 'nullable|string|max:500',
            'also_notify_in_app' => 'nullable|boolean',
        ]);

        $customEmails = is_array($validated['custom_emails'] ?? null)
            ? $validated['custom_emails']
            : preg_split('/[\s,;]+/', (string) ($validated['custom_emails'] ?? ''), -1, PREG_SPLIT_NO_EMPTY);

        if ($validated['recipient_group'] === 'custom' && empty($customEmails)) {
            return $this->error('Please provide at least one valid email address.', 422);
        }

        $campaign = $emailService->dispatchBroadcast(
            $request->user(),
            $validated['recipient_group'],
            $validated['subject'],
            $validated['body'],
            $customEmails ?: [],
            $validated['cta_label'] ?? 'Explore Thematic Baskets',
            $validated['cta_url'] ?? '/portfolio#baskets',
            (bool) ($validated['also_notify_in_app'] ?? true),
            $basket
        );

        $campaign->load(['admin:id,name,email', 'basket:id,name']);

        return $this->success(
            $campaign,
            "Basket email sent: {$campaign->sent_count} sent, {$campaign->skipped_count} skipped, {$campaign->failed_count} failed."
        );
    }
}
