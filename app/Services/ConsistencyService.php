<?php

namespace App\Services;

use App\Domain\Foods\LocalDay;
use App\Domain\Progress\Consistency;
use App\Domain\Training\Hydration;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Gathers each day's raw numbers (macros, sleep, water, sessions, HIIT, daylight, vitamin D, creatine, weigh-in) and grades them with the pure
 * Consistency class. Completed days older than a week are FROZEN in `day_scores` (fast, and an old day does not change when a target changes later);
 * the last 7 days are re-read every time because logging often lands late. Older days are scored newest-first, at most BACKFILL per request, so the
 * first visit never stalls; the rest fill in on the next visits (the page says so).
 */
class ConsistencyService
{
    public const BACKFILL = 60;

    public const HABITS = ['sun', 'vitd'];

    public function __construct(private HitStripService $strip) {}

    /** @return array<string,mixed> */
    public function overview(User $user, string $today, int $weeks = 52): array
    {
        $weeks = max(4, min(52, $weeks));
        // Grid columns are Monday-based weeks; the last column holds today.
        $dow = (int) date('N', strtotime($today)); // 1 = Mon
        $start = date('Y-m-d', strtotime($today . ' -' . (($weeks - 1) * 7 + $dow - 1) . ' days'));
        $dates = [];
        for ($t = strtotime($start); $t <= strtotime($today); $t += 86400) {
            $dates[] = date('Y-m-d', $t);
        }
        $firstData = $this->firstDataDate($user);
        $dates = array_values(array_filter($dates, fn ($d) => $firstData !== null && $d >= $firstData));

        $frozenBefore = date('Y-m-d', strtotime($today . ' -7 days'));
        $frozen = DB::table('day_scores')->where('user_id', $user->id)->whereIn('local_date', $dates)->where('local_date', '<', $frozenBefore)->get()->keyBy('local_date');

        $fresh = array_values(array_filter($dates, fn ($d) => $d >= $frozenBefore));
        $old = array_values(array_filter($dates, fn ($d) => $d < $frozenBefore && ! isset($frozen[$d])));
        rsort($old);
        $todo = array_slice($old, 0, self::BACKFILL);
        $pending = count($old) - count($todo);

        $raw = $this->raw($user, array_merge($fresh, $todo), $today);
        foreach ($todo as $d) {
            $g = Consistency::grade($raw[$d]);
            DB::table('day_scores')->updateOrInsert(['user_id' => $user->id, 'local_date' => $d],
                ['raw' => json_encode($raw[$d]), 'xp' => Consistency::xp($g['hits']), 'updated_at' => now(), 'created_at' => now()]);
        }

        $days = [];
        foreach ($dates as $d) {
            $r = isset($frozen[$d]) ? json_decode($frozen[$d]->raw, true) : ($raw[$d] ?? null);
            if ($r === null) {
                $days[] = ['date' => $d, 'pending' => true]; // not scored yet (older days filling in)

                continue;
            }
            $g = Consistency::grade($r);
            $days[] = ['date' => $d, 'pending' => false, 'hits' => $g['hits'], 'levels' => $g['levels'], 'xp' => Consistency::xp($g['hits']), 'raw' => $r, 'today' => $d === $today];
        }

        // Lifetime XP: everything frozen plus the days just scored. Only goes up; no decay.
        $xp = (int) DB::table('day_scores')->where('user_id', $user->id)->where('local_date', '<', $frozenBefore)->sum('xp')
            + (int) array_sum(array_map(fn ($d) => $d['pending'] ?? false ? 0 : ($d['date'] >= $frozenBefore ? $d['xp'] : 0), $days));

        return [
            'days' => $days, 'today' => $today, 'weeks' => $weeks, 'pending' => $pending,
            'level' => Consistency::level($xp),
            'targets' => ['sleepMin' => $this->sleepTarget($user), 'waterMl' => $this->waterTarget($user)],
            'metrics' => Consistency::METRICS,
        ];
    }

    /**
     * Graded days for the given dates, read fresh (nothing is frozen or stored). Used by the monthly recap.
     *
     * @param list<string> $dates
     * @return list<array{date:string,hits:array<string,?bool>,xp:int}>
     */
    public function daysFor(User $user, array $dates, string $today): array
    {
        $out = [];
        foreach ($this->raw($user, $dates, $today) as $d => $r) {
            $h = Consistency::grade($r)['hits'];
            $out[] = ['date' => $d, 'hits' => $h, 'xp' => Consistency::xp($h)];
        }

        return $out;
    }

    /** @return array{sun:bool,vitd:bool} */
    public function habitsFor(User $user, string $date): array
    {
        $on = DB::table('habit_logs')->where('user_id', $user->id)->where('local_date', $date)->pluck('habit')->all();

        return ['sun' => in_array('sun', $on, true), 'vitd' => in_array('vitd', $on, true)];
    }

    public function setHabit(User $user, string $habit, string $date, bool $on): void
    {
        $key = ['user_id' => $user->id, 'habit' => $habit, 'local_date' => $date];
        if ($on) {
            DB::table('habit_logs')->insertOrIgnore($key + ['created_at' => now(), 'updated_at' => now()]);
        } else {
            DB::table('habit_logs')->where($key)->delete();
        }
        // A frozen day that is edited must be re-read next time.
        DB::table('day_scores')->where('user_id', $user->id)->where('local_date', $date)->delete();
    }

    private function sleepTarget(User $user): int
    {
        return (int) ($user->profile->sleep_target_min ?: RecoveryService::DEFAULT_SLEEP_TARGET_MIN);
    }

    private function waterTarget(User $user): int
    {
        return Hydration::dailyFluidMl((string) $user->profile->sex);
    }

    /** The earliest day with anything logged, so a new account does not show a year of empty squares. */
    private function firstDataDate(User $user): ?string
    {
        $c = array_filter([
            DB::table('food_logs')->where('user_id', $user->id)->min('local_date'),
            DB::table('water_logs')->where('user_id', $user->id)->min('local_date'),
            DB::table('workout_logs')->where('user_id', $user->id)->where('status', 'done')->min('local_date'),
            DB::table('watch_days')->where('user_id', $user->id)->min('local_date'),
            DB::table('habit_logs')->where('user_id', $user->id)->min('local_date'),
            DB::table('weight_logs')->where('user_id', $user->id)->min('local_date'),
        ]);

        return $c ? substr((string) min($c), 0, 10) : null;
    }

    /** @param list<string> $dates @return array<string,array<string,mixed>> */
    private function raw(User $user, array $dates, string $today): array
    {
        if (! $dates) {
            return [];
        }
        $id = $user->id;
        $lo = min($dates);
        $hi = max($dates);
        $between = fn ($t) => DB::table($t)->where('user_id', $id)->whereBetween('local_date', [$lo, $hi]);
        $sleepT = $this->sleepTarget($user);
        $waterT = $this->waterTarget($user);

        $sleep = $between('watch_days')->whereNotNull('sleep_secs')->pluck('sleep_secs', 'local_date')->map(fn ($s) => (int) round($s / 60));
        $water = $between('water_logs')->groupBy('local_date')->selectRaw('local_date, sum(ml) as ml')->pluck('ml', 'local_date');
        $done = $between('workout_logs')->where('status', 'done')->selectRaw('local_date, type')->get()->groupBy('local_date');
        $hevy = $between('hevy_workouts')->selectRaw('local_date, count(*) as n')->groupBy('local_date')->pluck('n', 'local_date');
        $habits = $between('habit_logs')->get()->groupBy('local_date');
        $creatine = $between('supplement_logs')->where('name', 'creatine')->pluck('local_date')->map(fn ($d) => substr((string) $d, 0, 10))->flip();
        $weighed = $between('weight_logs')->pluck('local_date')->map(fn ($d) => substr((string) $d, 0, 10))->flip();

        // Macros: the same judgement as the "last 5 days" strip (hit rules, your own tolerances, 40% logged = a logged day).
        $macro = collect($this->strip->forDates($user, $dates)['days'])->keyBy('date');

        $out = [];
        foreach ($dates as $d) {
            $m = $macro[$d] ?? null;
            $w = $done[$d] ?? collect();
            $h = ($habits[$d] ?? collect())->pluck('habit')->all();
            $out[$d] = [
                'logged' => (bool) ($m['logged'] ?? false),
                'hits' => $m && ! empty($m['hits']) ? ['kcal' => (bool) ($m['hits']['kcal'] ?? false), 'protein' => (bool) ($m['hits']['protein'] ?? false), 'carbs' => (bool) ($m['hits']['carbs'] ?? false)] : null,
                'kcal' => $m ? ['e' => $m['eaten']['kcal'], 't' => $m['target']['kcal']] : null,
                'protein' => $m ? ['e' => $m['eaten']['protein'], 't' => $m['target']['protein']] : null,
                'carbs' => $m ? ['e' => $m['eaten']['carbs'], 't' => $m['target']['carbs']] : null,
                'sleepMin' => isset($sleep[$d]) ? (int) $sleep[$d] : null, 'sleepTargetMin' => $sleepT,
                'waterMl' => (int) ($water[$d] ?? 0), 'waterTargetMl' => $waterT,
                // A Hevy session also becomes a done workout row, so take the larger count instead of adding (no double counting).
                'sessions' => max($w->count(), (int) ($hevy[$d] ?? 0)),
                'hiit' => $w->whereIn('type', ['hiit', 'norwegian_4x4'])->count(),
                'sun' => in_array('sun', $h, true), 'vitd' => in_array('vitd', $h, true),
                'creatine' => isset($creatine[$d]), 'weighed' => isset($weighed[$d]),
            ];
        }

        return $out;
    }
}
