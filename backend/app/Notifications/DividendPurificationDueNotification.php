<?php

namespace App\Notifications;

use App\Models\Company;
use App\Models\Dividend;
use App\Models\Holding;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class DividendPurificationDueNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public Company $company;
    public Holding $holding;
    public Dividend $dividend;
    public float $purificationDue;

    /**
     * Create a new notification instance.
     */
    public function __construct(Company $company, Holding $holding, Dividend $dividend, float $purificationDue)
    {
        $this->company = $company;
        $this->holding = $holding;
        $this->dividend = $dividend;
        $this->purificationDue = $purificationDue;
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        $firstName = $notifiable->first_name ?? explode(' ', $notifiable->name ?? '')[0] ?? 'there';
        $symbol = $this->company->symbol ?? $this->holding->symbol;
        $companyName = $this->company->name ?? $symbol;
        $payDate = $this->dividend->pay_date ? \Carbon\Carbon::parse($this->dividend->pay_date)->format('M j, Y') : 'today';

        $subject = "💧 {$symbol} Dividend Paid Today";

        return (new MailMessage)
            ->subject($subject)
            ->greeting('As-salamu alaykum, ' . $firstName . '!')
            ->line("**{$companyName} ({$symbol})** has officially paid a dividend today (**{$payDate}**).")
            ->line('Because this holding is subject to AAOIFI Shariah dividend purification, please log in to the Irshad app or web portal to view your dividend details and exact purification amount due.')
            ->action('Log In to View Purification Details', config('app.frontend_url', 'https://iirshad.com') . '/portfolio#purification')
            ->line('May Allah accept your good deeds and bless your lawful earnings.')
            ->salutation('Jazakallah Khair, The Irshad Team');
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'company_id' => $this->company->id ?? null,
            'symbol' => $this->company->symbol ?? $this->holding->symbol,
            'dividend_id' => $this->dividend->id ?? null,
            'purification_due' => $this->purificationDue,
        ];
    }
}
