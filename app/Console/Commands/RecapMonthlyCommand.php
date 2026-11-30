<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\MonthlyRecapService;
use App\Services\Push\PushService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class RecapMonthlyCommand extends Command
{
    protected $signature = 'recap:monthly';

    protected $description = 'On the 1st (from 08:00 local), make last month\'s recap and tell people who turned it on that it is ready (once per month)';

    public function handle(MonthlyRecapService $svc, PushService $push): int
    {
        foreach (User::with('profile')->get() as $user) {
            if (! $user->profile) {
                continue;
            }
            $local = now($user->profile->tz);
            if ($local->day !== 1 || $local->hour < 8) {
                continue;
            }
            $month = MonthlyRecapService::prevMonth($local->format('Y-m'));
            $p = $svc->get($user, $month);
            $row = DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', $month)->first();
            if (! $row || $row->notified_at !== null) {
                continue;
            }
            DB::table('monthly_recaps')->where('id', $row->id)->update(['notified_at' => now()]);   // before sending, so a retry never double notifies
            if (($p['empty'] ?? true) || ! PushService::configured() || ! $push->prefs($user)['recap']) {
                continue;
            }
            $n = $push->send($user, 'recap:' . $month, 'Your ' . $p['label'] . ' recap is ready', 'Tap to watch your month in review.', '/recap/' . $month, 'recap');
            $this->line("user {$user->id}: recap notification sent to {$n} device(s)");
        }

        return self::SUCCESS;
    }
}
