<?php

namespace App\Domain\Training;

/**
 * Goals and predictions for a lift. Pure PHP. Everything here is a rough extrapolation of YOUR OWN logged sets, shown as ranges.
 *
 * Prediction: your trend in estimated 1RM (kg per week, from Progression::projection) carried forward, as a RANGE: half the trend up to the
 * full trend, with gains capped because they really do slow down (ASSUMPTION: 4% per 4 weeks for the first 8 weeks, 2% per 4 weeks after).
 * Turning an estimated 1RM into "weight x reps" runs the Epley formula backwards leaving 1 rep in reserve, rounded DOWN to your smallest jump.
 * Not a promise, and not the rules of any program.
 *
 * Goal: "kg for reps" (reps 1-12, where the estimate holds). REACHED only when a real working set met both numbers, never from an estimate.
 * Progress = how far your best estimated 1RM has moved from where it was when you set the goal toward the goal's estimated 1RM.
 */
final class LiftGoals
{
    public const FAST_CAP_PER_4W = 0.04;

    public const SLOW_CAP_PER_4W = 0.02;

    public const FAST_WEEKS = 8;

    public const MAX_REPS = 12;

    public const RIR = 1;

    public const LADDER_REPS = [3, 5, 8, 10];

    public const MILESTONES = [25, 50, 75];

    /** The most a lift can plausibly rise over $weeks, as a multiple of today's estimated 1RM. */
    public static function capFactor(float $weeks): float
    {
        return 1 + self::FAST_CAP_PER_4W * min($weeks, self::FAST_WEEKS) / 4 + self::SLOW_CAP_PER_4W * max(0.0, $weeks - self::FAST_WEEKS) / 4;
    }

    /** @return array{low:float,high:float} estimated 1RM range $weeks from now */
    public static function e1rmAt(float $latest, float $perWeek, float $weeks): array
    {
        $high = min($latest * self::capFactor($weeks), $latest + $perWeek * $weeks);
        $low = min($high, $latest + $perWeek * 0.5 * $weeks);

        return ['low' => round($low, 1), 'high' => round($high, 1)];
    }

    /**
     * Weights at set rep counts for an estimated 1RM range, rounded down to $step.
     * @return list<array{reps:int,kg_low:float,kg_high:float}>
     */
    public static function ladder(float $e1rmLow, float $e1rmHigh, float $step): array
    {
        $out = [];
        foreach (self::LADDER_REPS as $r) {
            $out[] = ['reps' => $r, 'kg_low' => Progression::weightFor($e1rmLow, $r, self::RIR, $step), 'kg_high' => Progression::weightFor($e1rmHigh, $r, self::RIR, $step)];
        }

        return $out;
    }

    /** Estimated 1RM a goal asks for, or null when the reps are outside 1-12. */
    public static function targetE1rm(float $kg, int $reps): ?float
    {
        return $reps < 1 || $reps > self::MAX_REPS ? null : Strength::e1rm($kg, $reps);
    }

    /**
     * First date a real working set met the goal (weight AND reps), else null.
     * @param list<array<string,mixed>> $sessions all sessions (deload weeks too: a lift you really did counts)
     */
    public static function reachedOn(array $sessions, string $exerciseId, float $kg, int $reps): ?string
    {
        usort($sessions, fn ($a, $b) => strcmp($a['date'], $b['date']));
        foreach ($sessions as $s) {
            foreach ($s['exercises'] as $ex) {
                if ((string) $ex['id'] !== $exerciseId) {
                    continue;
                }
                foreach ($ex['sets'] as $x) {
                    if (($x['type'] ?? 'normal') !== 'warmup' && ($x['kg'] ?? 0) >= $kg - 1e-9 && ($x['reps'] ?? 0) >= $reps) {
                        return $s['date'];
                    }
                }
            }
        }

        return null;
    }

    /**
     * Where a goal stands. $trend = ['latest'=>?float,'slope_per_week'=>?float] from Progression::projection (null slope = no usable trend).
     * @param array{kg:float,reps:int,date:?string,baseline_e1rm:?float,start:string} $goal
     * @return array<string,mixed>
     */
    public static function assess(array $goal, ?float $best, ?string $reachedOn, array $trend, string $today): array
    {
        $target = self::targetE1rm($goal['kg'], $goal['reps']);
        if ($reachedOn !== null) {
            return ['status' => 'reached', 'reached_on' => $reachedOn, 'progress_pct' => 100, 'milestones' => self::MILESTONES, 'target_e1rm' => $target, 'note' => 'You hit this one for real.'];
        }
        $base = (float) ($goal['baseline_e1rm'] ?? $best ?? 0);
        $progress = null;
        if ($target !== null && $best !== null && $target > $base) {
            $progress = (int) max(0, min(99, floor(($best - $base) / ($target - $base) * 100)));
        }
        $out = ['status' => 'in_progress', 'reached_on' => null, 'progress_pct' => $progress, 'milestones' => array_values(array_filter(self::MILESTONES, fn ($m) => $progress !== null && $progress >= $m)),
            'target_e1rm' => $target, 'weeks_left' => null, 'eta_weeks' => null, 'note' => ''];
        $weeksLeft = $goal['date'] !== null ? max(0.0, (strtotime($goal['date']) - strtotime($today)) / (7 * 86400)) : null;
        $out['weeks_left'] = $weeksLeft !== null ? round($weeksLeft, 1) : null;

        $latest = $trend['latest'] ?? null;
        $slope = $trend['slope_per_week'] ?? null;
        if ($target === null || $latest === null || $slope === null || $slope <= 0) {
            $out['note'] = $target === null ? 'Estimates only hold for 1-12 reps.' : 'No upward trend to project from yet, so there is no estimate of when. Keep logging.';
            $out['verdict'] = 'no_trend';

            return $out;
        }
        $need = $target - $latest;
        if ($need <= 0) {
            $out['verdict'] = 'close';
            $out['note'] = 'Your estimated 1RM is already at the level this goal needs. Go and lift it.';

            return $out;
        }
        $fast = min($slope, $latest * self::FAST_CAP_PER_4W / 4);   // the capped full-trend rate, kg per week
        $slow = $fast / 2;
        $out['eta_weeks'] = ['fast' => (int) ceil($need / $fast), 'slow' => (int) ceil($need / $slow)];
        if ($weeksLeft === null) {
            $out['verdict'] = 'open';
            $out['note'] = 'About ' . $out['eta_weeks']['fast'] . ' to ' . $out['eta_weeks']['slow'] . ' weeks at your recent trend (a rough range).';
        } elseif ($out['eta_weeks']['slow'] <= $weeksLeft) {
            $out['verdict'] = 'on_track';
            $out['note'] = 'On track even if progress runs at half your recent trend.';
        } elseif ($out['eta_weeks']['fast'] <= $weeksLeft) {
            $out['verdict'] = 'possible';
            $out['note'] = 'Doable at your full recent trend, not at half of it.';
        } else {
            $out['verdict'] = 'behind';
            $out['note'] = 'Needs faster progress than your recent trend, or a later date.';
        }

        return $out;
    }

    /** A goal to offer when you have none: your latest top reps at the 3-month upper estimate. Null when that is no heavier than now. @return array{kg:float,reps:int}|null */
    public static function suggest(float $latestKg, int $latestReps, float $e1rmHigh, float $step): ?array
    {
        $reps = max(1, min(self::MAX_REPS, $latestReps));
        $kg = Progression::weightFor($e1rmHigh, $reps, 0, $step);

        return $kg > $latestKg ? ['kg' => $kg, 'reps' => $reps] : null;
    }
}
