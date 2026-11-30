<?php

namespace App\Services;

use App\Domain\Progress\MonthlyRecap;
use App\Models\User;
use App\Services\Hevy\GoalsService;
use App\Services\Hevy\SessionCardsService;
use App\Services\Hevy\StrengthService;
use Illuminate\Support\Facades\DB;

/** Gathers one month's real numbers (and the month before) and hands them to the pure MonthlyRecap. Finished months are stored. */
class MonthlyRecapService
{
    public function __construct(private SessionCardsService $cards, private StrengthService $strength, private GoalsService $goals, private ConsistencyService $consistency) {}

    public static function validMonth(string $m): bool
    {
        return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $m) === 1;
    }

    public function currentMonth(User $user): string
    {
        return substr(now($user->profile->tz)->toDateString(), 0, 7);
    }

    public static function prevMonth(string $m): string
    {
        return date('Y-m', strtotime($m . '-01 -1 month'));
    }

    /** Months that have a stored recap, newest first. @return list<array{month:string,label:string,volume:?string,empty:bool}> */
    public function stored(User $user): array
    {
        return DB::table('monthly_recaps')->where('user_id', $user->id)->orderByDesc('month')->get()->map(function ($r) {
            $p = json_decode($r->payload, true);

            return ['month' => $r->month, 'label' => date('F Y', strtotime($r->month . '-01')), 'empty' => (bool) ($p['empty'] ?? false),
                'volume' => collect($p['slides'] ?? [])->firstWhere('kind', 'volume')['big']['value'] ?? null];
        })->all();
    }

    /** For the first days of a month: last month's recap, only when it was already made and has a story. @return array{month:string,label:string}|null */
    public function banner(User $user, string $today): ?array
    {
        if ((int) substr($today, 8, 2) > 5) {
            return null;
        }
        $m = self::prevMonth(substr($today, 0, 7));
        $row = DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', $m)->first();

        return $row && ! (json_decode($row->payload, true)['empty'] ?? true) ? ['month' => $m, 'label' => date('F', strtotime($m . '-01'))] : null;
    }

    /** The recap for a month: stored if finished and already made, a live preview for the current month, otherwise made now and stored. @return array<string,mixed> */
    public function get(User $user, string $month, bool $rebuild = false): array
    {
        $current = $this->currentMonth($user);
        if ($month === $current) {
            return $this->build($user, $month, true);
        }
        if ($rebuild) {
            DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', $month)->delete();
        }
        $row = DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', $month)->first();
        if ($row) {
            return json_decode($row->payload, true);
        }
        $p = $this->build($user, $month, false);
        DB::table('monthly_recaps')->insertOrIgnore(['user_id' => $user->id, 'month' => $month, 'payload' => json_encode($p), 'created_at' => now(), 'updated_at' => now()]);

        return $p;
    }

    /** @return array<string,mixed> */
    public function build(User $user, string $month, bool $partial): array
    {
        $tz = $user->profile->tz;
        $today = now($tz)->toDateString();
        $prev = self::prevMonth($month);
        $range = fn (string $m) => [$m . '-01', min(date('Y-m-t', strtotime($m . '-01')), $today)];
        [$from, $to] = $range($month);
        [$pFrom, $pTo] = $range($prev);
        $dates = fn (string $a, string $b) => $a > $b ? [] : array_map(fn ($t) => date('Y-m-d', $t), range(strtotime($a), strtotime($b), 86400));

        $in = fn (string $d, string $a, string $b) => $d >= $a && $d <= $b;
        $all = $this->strength->connected($user) ? $this->cards->cards($user, 800) : [];
        $cards = array_values(array_filter($all, fn ($c) => $in($c['date'], $from, $to)));
        $prevCards = array_values(array_filter($all, fn ($c) => $in($c['date'], $pFrom, $pTo)));
        $goals = $this->strength->connected($user)
            ? array_values(array_filter($this->goals->reachedGoals($user, $this->strength->sessions($user, 3650)), fn ($g) => $in($g['date'], $from, $to)))
            : [];

        $nights = fn (string $a, string $b) => DB::table('watch_days')->where('user_id', $user->id)->whereBetween('local_date', [$a, $b])->whereNotNull('sleep_secs')->pluck('sleep_secs')->map(fn ($s) => (int) round($s / 60))->all();
        $done = fn (string $a, string $b) => DB::table('workout_logs')->where('user_id', $user->id)->where('status', 'done')->whereBetween('local_date', [$a, $b])->get(['type', 'minutes'])->map(fn ($w) => ['type' => (string) $w->type, 'minutes' => $w->minutes !== null ? (int) $w->minutes : null])->all();
        $prevWorkouts = $done($pFrom, $pTo);

        return MonthlyRecap::build([
            'month' => $month, 'partial' => $partial, 'prevLabel' => date('F', strtotime($prev . '-01')),
            'cards' => $cards, 'prevCards' => $prevCards, 'goals' => $goals,
            'days' => $this->consistency->daysFor($user, $dates($from, $to), $today),
            'prevDays' => $this->consistency->daysFor($user, $dates($pFrom, $pTo), $today),
            'nights' => $nights($from, $to), 'prevNights' => $nights($pFrom, $pTo),
            'workouts' => $done($from, $to),
            'prevOtherSessions' => count(array_filter($prevWorkouts, fn ($w) => $w['type'] !== 'lifting')),
        ]);
    }
}
