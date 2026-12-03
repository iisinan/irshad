<?php

namespace App\Mail;

use App\Models\Basket;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AdminBroadcastEmail extends Mailable
{
    use Queueable, SerializesModels;

    public User $user;
    public string $emailSubject;
    public string $emailBody;
    protected ?string $ctaLabel;
    protected ?string $ctaUrl;
    public ?Basket $basket;

    public function __construct(
        User $user,
        string $emailSubject,
        string $emailBody,
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
        ?Basket $basket = null
    ) {
        $this->user = $user;
        $this->emailSubject = $emailSubject;
        $this->emailBody = $emailBody;
        $this->ctaLabel = $ctaLabel;
        $this->ctaUrl = $ctaUrl;
        $this->basket = $basket;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->emailSubject,
        );
    }

    public function content(): Content
    {
        $firstName = trim(explode(' ', (string) $this->user->name)[0] ?? '');
        if ($firstName === '') {
            $firstName = 'Investor';
        }

        $frontendUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'https://iirshad.com')), '/');

        $resolvedCtaUrl = null;
        if (! empty($this->ctaUrl)) {
            $trimmed = trim($this->ctaUrl);
            if (preg_match('/^https?:\/\//i', $trimmed)) {
                $resolvedCtaUrl = $trimmed;
            } elseif (str_starts_with($trimmed, '/')) {
                $resolvedCtaUrl = $frontendUrl . $trimmed;
            } else {
                $resolvedCtaUrl = $frontendUrl . '/' . $trimmed;
            }
        } elseif ($this->basket) {
            $resolvedCtaUrl = $frontendUrl . '/portfolio#baskets';
        }

        $resolvedCtaLabel = ! empty($this->ctaLabel)
            ? trim($this->ctaLabel)
            : ($this->basket ? 'Explore Irshad Thematic Baskets' : null);

        $basketSymbols = [];
        if ($this->basket) {
            $raw = $this->basket->symbols;
            $basketSymbols = is_array($raw) ? $raw : (json_decode((string) $raw, true) ?: []);
        }

        return new Content(
            markdown: 'emails.admin_broadcast',
            with: [
                'firstName' => $firstName,
                'bodyParagraphs' => preg_split("/\r\n|\n|\r/", trim($this->emailBody)),
                'ctaLabel' => $resolvedCtaLabel,
                'ctaUrl' => $resolvedCtaUrl,
                'basket' => $this->basket,
                'basketSymbols' => $basketSymbols,
                'dashboardUrl' => $frontendUrl . '/portfolio',
            ],
        );
    }
}
