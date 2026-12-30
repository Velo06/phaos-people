<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;

class NotifyAcademy implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;
    public array $backoff = [10, 60, 300];

    public function __construct(public string $event, public string $matricule) {}

    public function handle(): void
    {
        Http::withHeaders(['X-Webhook-Secret' => config('services.academy.webhook_secret')])
            ->timeout(10)
            ->post(config('services.academy.webhook_url'), [
                'event' => $this->event,
                'employee_id' => $this->matricule,
            ])
            ->throw();
    }
}
