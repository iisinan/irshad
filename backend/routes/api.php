<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AdminBasketController;
use App\Http\Controllers\AdminCampaignController;
use App\Http\Controllers\AdminComplianceController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\Api\V1\CorporateDisclosureController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BasketController;
use App\Http\Controllers\BrokerageController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\DirectoryController;
use App\Http\Controllers\FavoriteController;
use App\Http\Controllers\GalleryController;
use App\Http\Controllers\HistoryController;
use App\Http\Controllers\InstitutionApiController;
use App\Http\Controllers\InstitutionController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\PriceAlertController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicOverviewController;
use App\Http\Controllers\ResourceController;
use App\Http\Controllers\SectorController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\StockController;
use App\Http\Controllers\TradeController;
use App\Http\Controllers\UpdatesController;
use App\Http\Controllers\VerificationController;
use App\Http\Controllers\WatchlistController;
use App\Http\Controllers\ZakatController;
use App\Http\Middleware\AdminMiddleware;
use App\Http\Middleware\InstitutionApiAuthMiddleware;
use App\Http\Middleware\InstitutionMiddleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\SuggestionController;


/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function () {
    // ── Public Auth ──────────────────────────────────────────────────────
    Route::middleware('throttle:20,1')->group(function () {
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/forgot-password', [PasswordResetController::class, 'sendResetLink']);
        Route::post('/reset-password', [PasswordResetController::class, 'reset']);
        Route::post('/auth/google', [AuthController::class, 'googleLogin']);
        Route::post('/auth/apple', [AuthController::class, 'appleLogin']);

    });

    Route::get('/email/verify/{id}/{hash}', [VerificationController::class, 'verify'])->name('verification.verify');
    Route::get('/clear-cache-temp', function () {
        Artisan::call('cache:clear');
        Cache::tags(['stocks'])->flush();

        return 'Cache cleared';
    });

    Route::get('/sync-staged-compliance', function () {
        \Illuminate\Support\Facades\Artisan::call('migrate --force');

        // Resolve any reviews where the compliance tier did not change (same compliance)
        $pendingReviews = \App\Models\ComplianceReview::where('status', 'pending')->get();
        foreach ($pendingReviews as $rev) {
            $normOld = \App\Services\AaoifiComplianceService::normalizeStatus($rev->old_status);
            $normNew = \App\Services\AaoifiComplianceService::normalizeStatus($rev->new_status);

            if ($normOld === $normNew) {
                $rev->update([
                    'status' => 'approved',
                    'reviewed_at' => now(),
                ]);

                if ($rev->company) {
                    app()->instance('verdict.unlock', true);
                    $rev->company->update(['current_status' => $rev->new_status]);
                    app()->instance('verdict.unlock', false);

                    \App\Models\StockStatus::updateOrCreate(
                        ['company_id' => $rev->company_id],
                        [
                            'status' => $rev->new_status,
                            'reason' => preg_replace('/^SCHOLAR REVIEW REQUIRED:\s*/i', '', $rev->reason),
                            'verified_by_scholar' => false,
                            'last_updated' => now(),
                        ]
                    );

                    $aaoifiScreening = \App\Models\AaoifiScreening::where('company_id', $rev->company_id)->latest()->first();
                    if ($aaoifiScreening) {
                        $aaoifiScreening->update(['final_status' => $rev->new_status]);
                    }
                }
            }
        }

        \Illuminate\Support\Facades\Artisan::call('cache:clear');
        \Illuminate\Support\Facades\Cache::flush();
        try { \Illuminate\Support\Facades\Cache::tags(['stocks'])->flush(); } catch (\Throwable $e) {}
        try { \Illuminate\Support\Facades\Cache::tags(['aaoifi'])->flush(); } catch (\Throwable $e) {}

        $pendingCount = \App\Models\ComplianceReview::where('status', 'pending')->count();
        $remainingPending = \App\Models\ComplianceReview::with('company')
            ->where('status', 'pending')
            ->get(['id', 'company_id', 'status', 'old_status', 'new_status', 'created_at']);

        $recentHistory = \App\Models\ComplianceReview::with('company')
            ->whereIn('status', ['approved', 'rejected'])
            ->orderBy('reviewed_at', 'desc')
            ->take(6)
            ->get(['id', 'company_id', 'status', 'old_status', 'new_status', 'reviewed_at']);

        return response()->json([
            'status' => 'success',
            'message' => 'Processed same-compliance auto-approvals and flushed caches.',
            'pending_count' => $pendingCount,
            'remaining_pending' => $remainingPending,
            'recent_history' => $recentHistory,
        ]);
    });

    // ── Public Media (unthrottled, browser-cached) ───────────────────────
    Route::get('/gallery/media/{filename}', [GalleryController::class, 'media'])->where('filename', '[A-Za-z0-9._-]+');

    // ── Public Data (no auth required) ───────────────────────────────────
    Route::middleware('throttle:60,1')->group(function () {
        Route::get('/resources', [ResourceController::class, 'index']);
        Route::get('/resources/media/{filename}', [ResourceController::class, 'media'])->where('filename', '[A-Za-z0-9._-]+');
        Route::get('/stocks/media/{filename}', [AdminController::class, 'tickerMedia'])->where('filename', '[A-Za-z0-9._-]+');
        Route::get('/gallery', [GalleryController::class, 'index']);
        Route::get('/settings', [SettingsController::class, 'index']);
        Route::get('/sectors', [SectorController::class, 'index']);
        Route::get('/disclosures', [CorporateDisclosureController::class, 'index']);
        Route::get('/news', [NewsController::class, 'index']);
        Route::get('/zakat/prices', [ZakatController::class, 'getPrices']);
        Route::get('/directory', [DirectoryController::class, 'index']);
    });

    Route::post('/chat/public', [ChatController::class, 'publicMessage'])->middleware('throttle:15,1');

    // Webhooks (No auth required)
    Route::post('/webhooks/squad', [\App\Http\Controllers\SubscriptionController::class, 'webhook']);
    Route::post('/webhooks/apple', [\App\Http\Controllers\SubscriptionController::class, 'appleWebhook']);
    Route::post('/webhooks/ses', [\App\Http\Controllers\SesWebhookController::class, 'handle']);

    // Baskets Public Routes (placed before /stocks/{symbol} wildcard)
    Route::get('/stocks/baskets', [BasketController::class, 'index']);
    Route::get('/stocks/baskets/{basket}', [BasketController::class, 'show']);
    Route::get('/baskets', [BasketController::class, 'index']);
    Route::get('/baskets/{basket}', [BasketController::class, 'show']);
    Route::get('/plans', [\App\Http\Controllers\SubscriptionController::class, 'plans']);

    // Public Stock Browsing & Guest Screening (auth optional; quota enforced when authenticated)
    Route::middleware('throttle:60,1')->group(function () {
        Route::get('/stocks', [StockController::class, 'index']);
        Route::get('/stocks/compliance-changes', [StockController::class, 'complianceChanges']);
        Route::get('/stocks/search', [StockController::class, 'search']);
        Route::get('/stocks/ngx', [StockController::class, 'ngx']);
        Route::get('/stocks/{symbol}/aaoifi-screening', [StockController::class, 'aaoifiScreening']);
        Route::get('/stocks/{symbol}', [StockController::class, 'show'])->where('symbol', '^(?!baskets$).*');
    });

    Route::middleware('auth:sanctum')->group(function () {
        // Strict rate limit on AI stock analysis & chat
        Route::middleware('throttle:60,1')->group(function () {
            Route::get('/stocks/{symbol}/analysis', [StockController::class, 'getAiAnalysis']);
        });

        Route::post('/stocks/{symbol}/chat', [StockController::class, 'chatAboutStock']);
    });

    // ── Public Overview / Landing Page ──
    Route::get('/public/stats', [PublicOverviewController::class, 'stats']);
    Route::get('/public/recent-screenings', [PublicOverviewController::class, 'recentScreenings']);
    Route::get('/public/latest-reports', [PublicOverviewController::class, 'latestReports']);
    Route::get('/public/business-news', [PublicOverviewController::class, 'businessNews']);

    // ── Institutional Presentation Demo (Public-safe market & factsheet presets) ──
    Route::middleware('throttle:30,1')->group(function () {
        Route::get('/institution/demo-presets', [InstitutionController::class, 'demoPresets']);
        Route::post('/institution/demo-screen', [InstitutionController::class, 'screenPortfolio']);
    });

    // One-click email link routes — no login required, UUID is the security token
    Route::get('/admin/compliance-reviews/{id}/approve-link', [AdminComplianceController::class, 'approveViaLink']);
    Route::get('/admin/compliance-reviews/{id}/reject-link', [AdminComplianceController::class, 'rejectViaLink']);

    // ── Protected Routes ─────────────────────────────────────────────────
    
// Keep-Alive Ping Route
Route::get('/ping', function () {
    try {
        \Illuminate\Support\Facades\DB::select('SELECT 1');
        return response()->json(['status' => 'alive', 'db' => 'connected', 'time' => now()]);
    } catch (\Exception $e) {
        return response()->json(['status' => 'alive', 'db' => 'disconnected', 'error' => $e->getMessage()], 500);
    }
});

Route::middleware('auth:sanctum')->group(function () {

        // Admin Compliance Routes (requires login — for dashboard use)
        Route::get('/admin/stats', [AdminComplianceController::class, 'getStats']);
        Route::get('/admin/compliance-reviews', [AdminComplianceController::class, 'index']);
        Route::get('/admin/compliance-reviews/history', [AdminComplianceController::class, 'history']);
        Route::get('/admin/compliance-reviews/system-logs', [AdminComplianceController::class, 'systemLogs']);
        Route::post('/admin/compliance-reviews/{id}/approve', [AdminComplianceController::class, 'approve']);
        Route::post('/admin/compliance-reviews/{id}/reject', [AdminComplianceController::class, 'reject']);
        Route::post('/admin/compliance-reviews/bulk-approve', [AdminComplianceController::class, 'bulkApprove']);
        Route::post('/admin/compliance-reviews/bulk-reject', [AdminComplianceController::class, 'bulkReject']);

        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/email/verification-notification', [VerificationController::class, 'resend'])->name('verification.send');

        // Custom Baskets
        Route::post('/stocks/baskets', [BasketController::class, 'store']);
        Route::delete('/stocks/baskets/{basket}', [BasketController::class, 'destroy']);
        Route::post('/stocks/baskets/{basket}/invest', [BasketController::class, 'invest']);
        Route::put('/stocks/baskets/{basket}', [BasketController::class, 'update']);

        // Profile
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::delete('/account', [AccountController::class, 'destroy']);

        // Products (Scanner & Search)
        Route::get('/products', [ProductController::class, 'index']);
        Route::post('/scan', [ProductController::class, 'scan']);
        Route::get('/products/search', [ProductController::class, 'search']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::get('/products/{barcode}', [ProductController::class, 'showByBarcode']);
        Route::put('/products/{product}/status', [ProductController::class, 'updateStatus']);

        // ── Stocks ── (order matters: specific routes before {symbol} wildcard)
        // Baskets moved to public routes above
        Route::get('/stocks/check/{symbol}', [StockController::class, 'check']);
        Route::put('/stocks/{symbol}/status', [StockController::class, 'updateStatus']); // Scholar/Admin only (role checked in controller)

        // Billing (Legacy mock upgrade retired; all paid plans go through /subscription/initialize & /webhooks/squad)

        // Verification
        Route::post('/email/resend', [VerificationController::class, 'resend']);

        // Suggestions
        Route::post('/suggestions', [SuggestionController::class, 'store']);

        // AI Chatboard
        Route::get('/chat/conversations', [ChatController::class, 'conversations']);
        Route::get('/chat/conversations/{id}', [ChatController::class, 'show']);
        Route::post('/chat/message', [ChatController::class, 'sendMessage'])->middleware('throttle:20,1');
        Route::post('/chat/messages/{messageId}/feedback', [ChatController::class, 'feedback']);
        Route::post('/chat/conversations/{conversationId}/escalate', [ChatController::class, 'escalate']);
        Route::post('/chat/conversations/{conversationId}/resume-ai', [ChatController::class, 'resumeAi']);


                // Utils
        Route::get('/utils/check-iframe', function (\Illuminate\Http\Request $request) {
            $url = $request->query('url');
            if (!$url) return response()->json(['can_iframe' => false]);
            try {
                // Use a short timeout context
                $context = stream_context_create(['http' => ['method' => 'HEAD', 'timeout' => 2]]);
                $headers = @get_headers($url, 1, $context);
                if (!$headers) return response()->json(['can_iframe' => false]);
                $headers = array_change_key_case($headers, CASE_LOWER);
                
                $xFrameOptions = $headers['x-frame-options'] ?? null;
                if ($xFrameOptions) {
                    $val = is_array($xFrameOptions) ? end($xFrameOptions) : $xFrameOptions;
                    if (in_array(strtolower(trim($val)), ['deny', 'sameorigin'])) {
                        return response()->json(['can_iframe' => false]);
                    }
                }
                $csp = $headers['content-security-policy'] ?? null;
                if ($csp) {
                    $val = is_array($csp) ? end($csp) : $csp;
                    if (strpos(strtolower($val), 'frame-ancestors') !== false) {
                        return response()->json(['can_iframe' => false]);
                    }
                }
                return response()->json(['can_iframe' => true]);
            } catch (\Exception $e) {
                return response()->json(['can_iframe' => false]);
            }
        });

        // ── Verified Protected Routes (Require Email Verification) ──
        Route::middleware('verified')->group(function () {
            // Brokerage
            Route::post('/brokerage/link', [BrokerageController::class, 'link']);
            Route::get('/brokerage/accounts', [BrokerageController::class, 'accounts']);
            Route::post('/brokerage/trade', [BrokerageController::class, 'trade']);

            // Portfolio & Trading
            Route::get('/portfolio', [PortfolioController::class, 'index']);
            Route::post('/portfolio/purify', [PortfolioController::class, 'purify']);
            Route::get('/portfolio/movers', [PortfolioController::class, 'movers']);
            Route::post('/broker/link', [TradeController::class, 'linkBroker']);
            Route::post('/broker/trade', [TradeController::class, 'executeTrade']);

            Route::post('/portfolio', [PortfolioController::class, 'store']);
            Route::post('/portfolio/bulk', [PortfolioController::class, 'bulkStore']);
            Route::post('/portfolio/statement/parse', [PortfolioController::class, 'parseStatement']);
            Route::put('/portfolio/{id}', [PortfolioController::class, 'update']);
            Route::delete('/portfolio/{id}', [PortfolioController::class, 'destroy']);

            // Watchlist
            Route::get('/watchlist', [WatchlistController::class, 'index']);
            Route::post('/watchlist', [WatchlistController::class, 'store']);
            Route::post('/watchlist/bulk', [WatchlistController::class, 'bulkStore']);
            Route::put('/watchlist/{symbol}', [WatchlistController::class, 'update']);
            Route::delete('/watchlist/{symbol}', [WatchlistController::class, 'destroy']);

            // Onboarding (atomic: bulk watchlist + mark onboarded in one request)
            Route::post('/onboard', [WatchlistController::class, 'onboard']);

            // Favorites
            Route::get('/favorites', [FavoriteController::class, 'index']);
            Route::post('/favorites', [FavoriteController::class, 'store']);
            Route::put('/favorites/{favorite}', [FavoriteController::class, 'update']);
            Route::delete('/favorites/{favorite}', [FavoriteController::class, 'destroy']);

            // Subscriptions
            Route::post('/subscription/initialize', [\App\Http\Controllers\SubscriptionController::class, 'initialize']);
            Route::post('/subscription/verify', [\App\Http\Controllers\SubscriptionController::class, 'verify']);
            Route::post('/subscription/apple/verify', [\App\Http\Controllers\SubscriptionController::class, 'verifyApplePurchase']);
            Route::post('/subscription/cancel', [\App\Http\Controllers\SubscriptionController::class, 'cancel']);
            Route::get('/subscription/status', [\App\Http\Controllers\SubscriptionController::class, 'status']);
            Route::get('/subscription/transactions', [\App\Http\Controllers\SubscriptionController::class, 'transactions']);
            Route::post('/subscription/magic-link', [\App\Http\Controllers\SubscriptionController::class, 'sendMagicLink']);
            Route::post('/subscription/threshold-hit', [\App\Http\Controllers\SubscriptionController::class, 'recordThresholdHit'])->withoutMiddleware(['verified']);

            // History
            Route::get('/history', [HistoryController::class, 'index']);
            Route::post('/history', [HistoryController::class, 'store']);
        });

        // Price Alerts
        Route::get('/alerts', [PriceAlertController::class, 'index']);
        Route::post('/stocks/{symbol}/alerts', [PriceAlertController::class, 'store']);
        Route::put('/alerts/{id}', [PriceAlertController::class, 'update']);
        Route::delete('/alerts/{id}', [PriceAlertController::class, 'destroy']);

        // Notifications (Inbox)
        Route::get('/notifications', [NotificationController::class, 'inbox']);
        Route::get('/notifications/inbox', [NotificationController::class, 'inbox']);
        Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::put('/notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::put('/notifications/{id}/read', [NotificationController::class, 'markRead']);
        Route::put('/notifications/{id}/archive', [NotificationController::class, 'archive']);
        Route::delete('/notifications/clear-all', [NotificationController::class, 'clearAll']);
        Route::delete('/notifications/{id}', [NotificationController::class, 'destroy']);
        Route::post('/notifications/test', [NotificationController::class, 'sendTestNotification']);
        Route::post('/notifications/subscribe', function (Request $request) {
            $request->validate(['fcm_token' => 'required|string']);
            auth()->user()->update(['fcm_token' => $request->fcm_token]);

            return response()->json(['message' => 'Successfully subscribed to push notifications']);
        });
        
        Route::post('/notifications/unsubscribe', function (Request $request) {
            auth()->user()->update(['fcm_token' => null]);
            return response()->json(['message' => 'Successfully unsubscribed from push notifications']);
        });

        // Updates — News & Insights, Monthly Spotlight, Digest preferences
        Route::get('/updates/news', [UpdatesController::class, 'newsAndInsights']);
        Route::get('/updates/monthly-spotlight', [UpdatesController::class, 'monthlySpotlight']);
        Route::get('/updates/digest', [UpdatesController::class, 'digestPreference']);
        Route::put('/updates/digest', [UpdatesController::class, 'updateDigestPreference']);

        // Automated Zakat Calculation
        Route::post('/zakat/calculate', [ZakatController::class, 'calculate']);

        // ── Admin Routes ─────────────────────────────────────────────────────
        Route::middleware(AdminMiddleware::class)->group(function () {
            // Admin Suggestions & Live AI Chat Handoff
            Route::get('/admin/suggestions/unread-count', [SuggestionController::class, 'unreadCount']);
            Route::get('/admin/suggestions', [SuggestionController::class, 'index']);
            Route::put('/admin/suggestions/{id}/status', [SuggestionController::class, 'updateStatus']);
            Route::post('/admin/suggestions/{id}/reply', [SuggestionController::class, 'reply']);
            Route::delete('/admin/suggestions/{id}', [SuggestionController::class, 'destroy']);

            Route::get('/admin/chat/conversations', [ChatController::class, 'adminConversations']);
            Route::get('/admin/chat/conversations/{id}', [ChatController::class, 'adminShow']);
            Route::post('/admin/chat/conversations/{id}/reply', [ChatController::class, 'adminReply']);
            Route::post('/admin/chat/conversations/{id}/status', [ChatController::class, 'adminUpdateStatus']);

            // User Management
            Route::get('/admin/users', [AdminController::class, 'getUsers']);
            Route::post('/admin/users', [AdminController::class, 'createAdmin']);
            Route::put('/admin/users/{id}', [AdminController::class, 'updateUser']);
            Route::post('/admin/users/{id}/override-plan', [AdminController::class, 'overridePlan']);
            Route::delete('/admin/users/{id}', [AdminController::class, 'deleteUser']);
            Route::get('/admin/users/{id}/analytics', [AdminController::class, 'getUserAnalytics']);

            // Admin Finances / Payment Ledger
            Route::get('/admin/finances', [AdminController::class, 'getFinances']);
            Route::get('/admin/finances/export', [AdminController::class, 'exportFinancesCsv']);
            Route::post('/admin/finances/{id}/verify', [AdminController::class, 'verifyFinanceTransaction']);

            // Admin Alerts
            Route::get('/admin/alerts', [AdminController::class, 'getAlerts']);
            Route::post('/admin/alerts/{id}/resolve', [AdminController::class, 'resolveAlert']);

            // Admin Stock/Ticker Management
            Route::get('/admin/stocks/export', [AdminController::class, 'exportStocks']);
            Route::post('/admin/stocks/import/preview', [AdminController::class, 'previewImport']);
            Route::post('/admin/stocks/import/confirm', [AdminController::class, 'confirmImport']);
            Route::put('/admin/stocks/{symbol}', [AdminController::class, 'updateTickerAbout']);
            Route::post('/admin/stocks/{symbol}/news', [AdminController::class, 'addTickerNews']);
            Route::delete('/admin/stocks/{symbol}/news/{newsId}', [AdminController::class, 'deleteTickerNews']);
            Route::post('/admin/stocks/{symbol}/video', [AdminController::class, 'uploadTickerVideo']);
            Route::delete('/admin/stocks/{symbol}/video', [AdminController::class, 'deleteTickerVideo']);

            // AAOIFI Override
            Route::put('/stocks/{symbol}/aaoifi', [StockController::class, 'updateAaoifi']);

            // Financial Review Queue
            Route::get('/admin/financial-review', [\App\Http\Controllers\FinancialReviewQueueController::class, 'index']);
            Route::post('/admin/financial-review/{id}/approve', [\App\Http\Controllers\FinancialReviewQueueController::class, 'approve']);
            Route::post('/admin/financial-review/{id}/reject', [\App\Http\Controllers\FinancialReviewQueueController::class, 'reject']);

            // Resource Management
            Route::post('/resources', [ResourceController::class, 'store']);
            Route::put('/resources/{id}', [ResourceController::class, 'update']);
            Route::delete('/resources/{id}', [ResourceController::class, 'destroy']);

            // Landing Page Gallery Management
            Route::get('/admin/gallery', [GalleryController::class, 'adminIndex']);
            Route::post('/admin/gallery', [GalleryController::class, 'store']);
            Route::put('/admin/gallery/{id}', [GalleryController::class, 'update']);
            Route::delete('/admin/gallery/{id}', [GalleryController::class, 'destroy']);

            // Zakat Settings Management
            Route::put('/admin/settings', [SettingsController::class, 'update']);

            // Email Broadcast Campaigns
            Route::get('/admin/campaigns/audiences', [AdminCampaignController::class, 'audiences']);
            Route::post('/admin/campaigns/send', [AdminCampaignController::class, 'send']);
            Route::post('/admin/campaigns/test', [AdminCampaignController::class, 'sendTest']);

            // Irshad Thematic Baskets Management
            Route::get('/admin/baskets', [AdminBasketController::class, 'index']);
            Route::post('/admin/baskets', [AdminBasketController::class, 'store']);
            Route::put('/admin/baskets/{basket}', [AdminBasketController::class, 'update']);
            Route::delete('/admin/baskets/{basket}', [AdminBasketController::class, 'destroy']);
            Route::post('/admin/baskets/{basket}/email', [AdminBasketController::class, 'sendEmail']);
        });

        // ── Institutional Portal Routes (institution & admin roles) ─────────
        Route::middleware(InstitutionMiddleware::class)->group(function () {
            Route::get('/institution/workspace', [InstitutionController::class, 'workspace']);
            Route::post('/institution/screen-portfolio', [InstitutionController::class, 'screenPortfolio']);
            Route::post('/institution/smart-autofill', [InstitutionController::class, 'smartAutofill']);
            Route::get('/institution/portfolios', [InstitutionController::class, 'portfolios']);
            Route::post('/institution/portfolios', [InstitutionController::class, 'savePortfolio']);
            Route::delete('/institution/portfolios/{id}', [InstitutionController::class, 'deletePortfolio']);

            // Institutional API Key Management
            Route::get('/institution/api-keys', [InstitutionApiController::class, 'listKeys']);
            Route::post('/institution/api-keys', [InstitutionApiController::class, 'createKey']);
            Route::delete('/institution/api-keys/{id}', [InstitutionApiController::class, 'revokeKey']);
        });
    });

    // ── B2B Broker & Bank API (Authenticated via X-Api-Key / Bearer irsh_live_... or Sanctum) ──
    Route::middleware('throttle:120,1')->group(function () {
        Route::get('/b2b/stocks/compliant-universe', [InstitutionApiController::class, 'compliantUniverse'])
            ->middleware(InstitutionApiAuthMiddleware::class.':universe:read');
        Route::get('/b2b/stocks/{symbol}/pre-trade-check', [InstitutionApiController::class, 'preTradeCheck'])
            ->middleware(InstitutionApiAuthMiddleware::class.':pretrade:check');
        Route::post('/b2b/portfolio/screen', [InstitutionApiController::class, 'screenBook'])
            ->middleware(InstitutionApiAuthMiddleware::class.':portfolio:screen');
        Route::post('/b2b/portfolio/factsheet-data', [InstitutionApiController::class, 'factsheetData'])
            ->middleware(InstitutionApiAuthMiddleware::class.':portfolio:screen');
    });
});

// Root-level alias for Squad webhook (matches https://api.iirshad.com/api/webhooks/squad)
Route::post('/webhooks/squad', [\App\Http\Controllers\SubscriptionController::class, 'webhook']);
Route::post('/webhooks/apple', [\App\Http\Controllers\SubscriptionController::class, 'appleWebhook']);

