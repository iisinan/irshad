<?php

namespace App\Services;

use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AppleStoreService
{
    public const ROOT_CA_G3_FINGERPRINT = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';

    /**
     * Exact App Store product IDs mapped to Irshad plan slug & billing cycle.
     */
    public const PRODUCT_MAP = [
        'com.irshad.rawdha.quarterly' => ['slug' => 'pro', 'cycle' => 'quarterly'],
        'com.irshad.rawdha.yearly'    => ['slug' => 'pro', 'cycle' => 'yearly'],
        'com.irshad.noor.quarterly'   => ['slug' => 'max', 'cycle' => 'quarterly'],
        'com.irshad.noor.yearly'      => ['slug' => 'max', 'cycle' => 'yearly'],
    ];

    public function expectedBundleId(): string
    {
        return (string) config('services.apple.client_id', 'com.irshad.irshadMobile');
    }

    /**
     * Decode and cryptographically verify an Apple StoreKit 2 / ASSN v2 JWS string.
     *
     * @return array<string, mixed>|null
     */
    public function verifyJws(string $jws): ?array
    {
        $parts = explode('.', trim($jws));
        if (count($parts) !== 3) {
            Log::warning('AppleStoreService: malformed JWS (expected 3 segments)');
            return null;
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;
        $header = json_decode($this->base64UrlDecode($headerB64), true);
        $payload = json_decode($this->base64UrlDecode($payloadB64), true);
        $rawSig = $this->base64UrlDecode($sigB64);

        if (!is_array($header) || !is_array($payload) || $rawSig === '') {
            Log::warning('AppleStoreService: invalid JWS JSON or signature');
            return null;
        }

        if (($header['alg'] ?? '') !== 'ES256') {
            Log::warning('AppleStoreService: unexpected JWS alg', ['alg' => $header['alg'] ?? null]);
            return null;
        }

        $x5c = $header['x5c'] ?? null;
        if (!is_array($x5c) || count($x5c) < 2) {
            Log::warning('AppleStoreService: missing x5c certificate chain');
            return null;
        }

        $pems = [];
        foreach ($x5c as $certB64) {
            if (!is_string($certB64) || $certB64 === '') {
                return null;
            }
            $pems[] = "-----BEGIN CERTIFICATE-----\n"
                . chunk_split($certB64, 64, "\n")
                . "-----END CERTIFICATE-----\n";
        }

        $rootCertPath = resource_path('certs/AppleRootCA-G3.pem');
        if (!is_file($rootCertPath)) {
            Log::error('AppleStoreService: AppleRootCA-G3.pem missing from resources/certs');
            return null;
        }
        $trustedRootPem = (string) file_get_contents($rootCertPath);

        // Verify the provided root certificate (or last cert in chain) matches Apple Root CA - G3
        $lastCert = end($pems);
        $lastFingerprint = strtolower((string) @openssl_x509_fingerprint($lastCert, 'sha256'));
        if ($lastFingerprint !== self::ROOT_CA_G3_FINGERPRINT) {
            // Check if intermediate chains directly to our trusted root
            $verifyAgainstRoot = @openssl_x509_verify($lastCert, $trustedRootPem);
            if ($verifyAgainstRoot !== 1) {
                Log::warning('AppleStoreService: x5c root cert does not match Apple Root CA - G3');
                return null;
            }
        }

        // Verify certificate chain (leaf -> intermediate -> root)
        for ($i = 0; $i < count($pems) - 1; $i++) {
            $ok = @openssl_x509_verify($pems[$i], $pems[$i + 1]);
            if ($ok !== 1) {
                Log::warning('AppleStoreService: x5c chain verification failed', ['index' => $i]);
                return null;
            }
        }

        // Convert raw IEEE-P1363 ES256 signature (64 bytes r||s) to ASN.1 DER
        $derSig = strlen($rawSig) === 64 ? $this->joseSignatureToDer($rawSig) : $rawSig;
        $pubKey = @openssl_pkey_get_public($pems[0]);
        if (!$pubKey) {
            Log::warning('AppleStoreService: could not extract leaf public key');
            return null;
        }

        $signedData = "{$headerB64}.{$payloadB64}";
        $verified = @openssl_verify($signedData, $derSig, $pubKey, OPENSSL_ALGO_SHA256);
        if ($verified !== 1) {
            Log::warning('AppleStoreService: JWS signature verification failed');
            return null;
        }

        return $payload;
    }

    /**
     * Activate or update a user's Irshad subscription from a verified StoreKit 2 transaction payload.
     *
     * @param array<string, mixed> $tx
     */
    public function activateFromTransaction(User $user, array $tx, ?array $renewalInfo = null): Subscription
    {
        $bundleId = (string) ($tx['bundleId'] ?? '');
        if ($bundleId !== $this->expectedBundleId()) {
            throw new \InvalidArgumentException("Unexpected bundleId: {$bundleId}");
        }

        $productId = (string) ($tx['productId'] ?? '');
        $meta = self::PRODUCT_MAP[$productId] ?? null;
        if (!$meta) {
            throw new \InvalidArgumentException("Unknown Apple productId: {$productId}");
        }

        $plan = Plan::where('slug', $meta['slug'])->firstOrFail();
        $cycle = $meta['cycle'];

        $transactionId = (string) ($tx['transactionId'] ?? '');
        $origTxId = (string) ($tx['originalTransactionId'] ?? $transactionId);
        $txRef = 'APL_' . ($transactionId !== '' ? $transactionId : uniqid());

        $purchaseMs = isset($tx['purchaseDate']) ? (int) $tx['purchaseDate'] : null;
        $expiresMs = isset($tx['expiresDate']) ? (int) $tx['expiresDate'] : null;
        $revokedMs = isset($tx['revocationDate']) ? (int) $tx['revocationDate'] : null;

        $paidAt = $purchaseMs ? Carbon::createFromTimestampMsUTC($purchaseMs) : now();
        $expiresAt = $expiresMs
            ? Carbon::createFromTimestampMsUTC($expiresMs)
            : ($cycle === 'yearly' ? $paidAt->copy()->addYear() : $paidAt->copy()->addMonths(3));

        $autoRenew = true;
        if (is_array($renewalInfo) && array_key_exists('autoRenewStatus', $renewalInfo)) {
            $autoRenew = (int) $renewalInfo['autoRenewStatus'] === 1;
        }

        $isRevoked = $revokedMs !== null;
        $isExpired = $expiresAt->isPast();
        $status = $isRevoked ? 'canceled' : ($isExpired ? 'expired' : ($autoRenew ? 'active' : 'canceled'));

        // Record Apple price in kobo equivalent if available in NGN, else plan price
        $currency = strtoupper((string) ($tx['currency'] ?? 'NGN'));
        $amountMilli = isset($tx['price']) ? (int) $tx['price'] : 0; // Apple price is in milliunits (1/1000)
        $amountKobo = ($currency === 'NGN' && $amountMilli > 0)
            ? (int) round($amountMilli / 10)
            : (int) round($plan->priceForCycle($cycle) * 100);

        return DB::transaction(function () use (
            $user,
            $plan,
            $cycle,
            $txRef,
            $origTxId,
            $transactionId,
            $amountKobo,
            $currency,
            $paidAt,
            $expiresAt,
            $autoRenew,
            $status,
            $isRevoked,
            $tx
        ) {
            $existingTx = PaymentTransaction::where('transaction_ref', $txRef)->lockForUpdate()->first();
            $txType = ($existingTx ? $existingTx->type : (
                $origTxId !== '' && $origTxId !== $transactionId ? 'renewal' : 'initial'
            ));

            if (!$existingTx) {
                PaymentTransaction::create([
                    'user_id'         => $user->id,
                    'plan_id'         => $plan->id,
                    'billing_cycle'   => $cycle,
                    'gateway'         => 'apple',
                    'transaction_ref' => $txRef,
                    'gateway_ref'     => $origTxId,
                    'amount_kobo'     => $amountKobo,
                    'currency'        => $currency,
                    'status'          => $isRevoked ? 'failed' : 'success',
                    'type'            => $txType,
                    'paid_at'         => $paidAt,
                    'raw_payload'     => $tx,
                ]);
            }

            // Locate existing Apple subscription for this originalTransactionId (or user's active sub)
            $sub = null;
            if ($origTxId !== '') {
                $sub = Subscription::where('gateway', 'apple')
                    ->where('squad_token_id', $origTxId)
                    ->latest('id')
                    ->first();
            }

            $attrs = [
                'user_id'              => $user->id,
                'plan_id'              => $plan->id,
                'billing_cycle'        => $cycle,
                'gateway'              => 'apple',
                'squad_token_id'       => $origTxId !== '' ? $origTxId : null,
                'last_transaction_ref' => $txRef,
                'auto_renew'           => $autoRenew,
                'status'               => $status,
                'renews_at'            => $expiresAt,
                'ends_at'              => $isRevoked ? now() : ($autoRenew ? null : $expiresAt),
                'notes'                => 'Apple App Store (' . ($tx['environment'] ?? 'Production') . ')',
            ];

            if ($sub) {
                $sub->update($attrs);
            } else {
                // Close out any prior non-Apple active subscriptions when switching to Apple IAP
                Subscription::where('user_id', $user->id)
                    ->where('gateway', '!=', 'apple')
                    ->where('status', 'active')
                    ->update(['auto_renew' => false]);

                $sub = Subscription::create($attrs);
            }

            return $sub->fresh('plan');
        });
    }

    /**
     * Handle App Store Server Notifications V2 payload.
     */
    public function handleNotification(string $signedPayload): array
    {
        $notification = $this->verifyJws($signedPayload);
        if (!$notification) {
            return ['ok' => false, 'status' => 401, 'message' => 'Invalid signedPayload'];
        }

        $type = strtoupper((string) ($notification['notificationType'] ?? ''));
        $subtype = strtoupper((string) ($notification['subtype'] ?? ''));
        $data = $notification['data'] ?? [];

        $signedTx = is_array($data) ? ($data['signedTransactionInfo'] ?? null) : null;
        $signedRenewal = is_array($data) ? ($data['signedRenewalInfo'] ?? null) : null;

        $tx = is_string($signedTx) ? $this->verifyJws($signedTx) : null;
        $renewal = is_string($signedRenewal) ? $this->verifyJws($signedRenewal) : null;

        if (!$tx) {
            Log::info('AppleStoreService notification without signedTransactionInfo', ['type' => $type]);
            return ['ok' => true, 'status' => 200, 'message' => 'Acknowledged'];
        }

        if (($tx['bundleId'] ?? '') !== $this->expectedBundleId()) {
            Log::warning('AppleStoreService notification bundle mismatch', ['bundleId' => $tx['bundleId'] ?? null]);
            return ['ok' => false, 'status' => 400, 'message' => 'Bundle mismatch'];
        }

        $origTxId = (string) ($tx['originalTransactionId'] ?? '');
        $appAccountToken = (string) ($tx['appAccountToken'] ?? '');

        $sub = $origTxId !== ''
            ? Subscription::where('gateway', 'apple')->where('squad_token_id', $origTxId)->latest('id')->first()
            : null;

        $user = $sub?->user;
        if (!$user && $appAccountToken !== '' && is_numeric($appAccountToken)) {
            $user = User::find((int) $appAccountToken);
        }

        if (!$user) {
            Log::warning('AppleStoreService notification for unknown user/origTxId', [
                'type' => $type,
                'origTxId' => $origTxId,
            ]);
            return ['ok' => true, 'status' => 200, 'message' => 'No matching user'];
        }

        switch ($type) {
            case 'SUBSCRIBED':
            case 'DID_RENEW':
            case 'OFFER_REDEEMED':
            case 'RENEWAL_EXTENDED':
                $this->activateFromTransaction($user, $tx, $renewal);
                break;

            case 'DID_CHANGE_RENEWAL_STATUS':
                $autoRenew = is_array($renewal) ? ((int) ($renewal['autoRenewStatus'] ?? 0) === 1) : false;
                if ($sub) {
                    $sub->update([
                        'auto_renew' => $autoRenew,
                        'status'     => $autoRenew ? 'active' : 'canceled',
                        'ends_at'    => $autoRenew ? null : ($sub->renews_at ?? now()),
                    ]);
                }
                break;

            case 'DID_FAIL_TO_RENEW':
                if ($sub) {
                    $sub->update([
                        'status' => $subtype === 'GRACE_PERIOD' ? 'active' : 'past_due',
                    ]);
                }
                break;

            case 'EXPIRED':
                if ($sub) {
                    $sub->update([
                        'status'     => 'expired',
                        'auto_renew' => false,
                        'ends_at'    => now(),
                    ]);
                }
                break;

            case 'REFUND':
            case 'REVOKE':
                $tx['revocationDate'] = $tx['revocationDate'] ?? (int) round(microtime(true) * 1000);
                $this->activateFromTransaction($user, $tx, $renewal);
                break;

            default:
                Log::info('AppleStoreService notification ignored', ['type' => $type, 'subtype' => $subtype]);
                break;
        }

        return ['ok' => true, 'status' => 200, 'message' => 'Processed'];
    }

    private function base64UrlDecode(string $input): string
    {
        $remainder = strlen($input) % 4;
        if ($remainder) {
            $input .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($input, '-_', '+/'), true);
        return $decoded === false ? '' : $decoded;
    }

    /**
     * Convert a 64-byte JOSE ES256 signature (R || S) to ASN.1 DER format for OpenSSL.
     */
    private function joseSignatureToDer(string $sig): string
    {
        $r = ltrim(substr($sig, 0, 32), "\x00");
        $s = ltrim(substr($sig, 32, 32), "\x00");
        if ($r === '' || (ord($r[0]) & 0x80)) {
            $r = "\x00" . $r;
        }
        if ($s === '' || (ord($s[0]) & 0x80)) {
            $s = "\x00" . $s;
        }
        $derR = "\x02" . chr(strlen($r)) . $r;
        $derS = "\x02" . chr(strlen($s)) . $s;
        $seq = $derR . $derS;
        return "\x30" . chr(strlen($seq)) . $seq;
    }
}
