<?php

use App\Domain\Training\LiftGoals;

function gs(string $date, string $id, array $sets): array
{
    return ['date' => $date, 'exercises' => [['id' => $id, 'title' => 'Bench', 'muscle' => 'chest', 'secondary' => [], 'sets' => array_map(fn ($s) => ['type' => $s[2] ?? 'normal', 'kg' => $s[0], 'reps' => $s[1], 'rpe' => null], $sets)]]];
}

it('caps gains: 4% per 4 weeks for 8 weeks, then 2% per 4 weeks', function () {
    expect(LiftGoals::capFactor(4))->toBe(1.04)
        ->and(LiftGoals::capFactor(8))->toBe(1.08)
        ->and(round(LiftGoals::capFactor(26), 3))->toBe(1.17);   // 1.08 + 0.02 * 18 / 4 = 1.17
});

it('projects a range: half the trend up to the full trend, never past the cap', function () {
    expect(LiftGoals::e1rmAt(100.0, 0.5, 13))->toBe(['low' => 103.3, 'high' => 106.5])
        ->and(LiftGoals::e1rmAt(100.0, 3.0, 13)['high'])->toBe(110.5);   // trend says +39, the cap says 1.105
});

it('turns an estimated 1RM range into weights at set reps, rounded down to your jump', function () {
    $l = LiftGoals::ladder(110.0, 120.0, 2.5);
    expect($l[2])->toBe(['reps' => 8, 'kg_low' => 82.5, 'kg_high' => 90.0])->and(array_column($l, 'reps'))->toBe([3, 5, 8, 10]);
});

it('only asks for an estimate between 1 and 12 reps', function () {
    expect(LiftGoals::targetE1rm(100.0, 8))->toBe(126.7)->and(LiftGoals::targetE1rm(100.0, 1))->toBe(100.0)->and(LiftGoals::targetE1rm(100.0, 15))->toBeNull();
});

it('counts a goal as reached only from a real working set that met weight and reps', function () {
    $s = [gs('2026-11-01', 'b', [[100, 6], [60, 12, 'warmup']]), gs('2026-11-10', 'b', [[100, 7]]), gs('2026-11-20', 'b', [[100, 8], [100, 9]]), gs('2026-11-25', 'b', [[105, 8]])];
    expect(LiftGoals::reachedOn($s, 'b', 100.0, 8))->toBe('2026-11-20')
        ->and(LiftGoals::reachedOn($s, 'b', 110.0, 8))->toBeNull()
        ->and(LiftGoals::reachedOn($s, 'b', 60.0, 12))->toBeNull();   // the only 60 x 12 was a warm-up
});

it('does not count a warm-up as reaching the goal', function () {
    $s = [gs('2026-11-01', 'b', [[60, 12, 'warmup']])];
    expect(LiftGoals::reachedOn($s, 'b', 60.0, 12))->toBeNull();
});

it('shows progress from where you started to the goal, and milestones passed', function () {
    $g = ['kg' => 100.0, 'reps' => 8, 'date' => null, 'baseline_e1rm' => 100.0, 'start' => '2026-10-01'];   // target 126.7
    $a = LiftGoals::assess($g, 113.3, null, ['latest' => 113.3, 'slope_per_week' => 0.5], '2026-12-01');
    expect($a['status'])->toBe('in_progress')->and($a['progress_pct'])->toBe(49)->and($a['milestones'])->toBe([25]);
    $r = LiftGoals::assess($g, 130.0, '2026-11-20', [], '2026-12-01');
    expect($r['status'])->toBe('reached')->and($r['progress_pct'])->toBe(100)->and($r['reached_on'])->toBe('2026-11-20');
});

it('gives a verdict against the date, honestly', function () {
    $g = fn (?string $d) => ['kg' => 100.0, 'reps' => 8, 'date' => $d, 'baseline_e1rm' => 110.0, 'start' => '2026-10-01'];   // target 126.7, now 116.7 -> need 10
    $t = ['latest' => 116.7, 'slope_per_week' => 0.9];   // capped full rate = 116.7*.04/4 = 1.167 -> min(0.9, 1.167) = 0.9
    // need 10 kg: 12 weeks at the full rate (0.9/wk), 23 weeks at half
    expect(LiftGoals::assess($g('2027-06-01'), 116.7, null, $t, '2026-12-01')['verdict'])->toBe('on_track')      // 26 weeks left
        ->and(LiftGoals::assess($g('2027-03-01'), 116.7, null, $t, '2026-12-01')['verdict'])->toBe('possible')   // 13 weeks left
        ->and(LiftGoals::assess($g(null), 116.7, null, $t, '2026-12-01')['verdict'])->toBe('open')
        ->and(LiftGoals::assess($g('2026-12-20'), 116.7, null, $t, '2026-12-01')['verdict'])->toBe('behind');
});

it('refuses to project without an upward trend', function () {
    $g = ['kg' => 100.0, 'reps' => 8, 'date' => '2027-03-01', 'baseline_e1rm' => 110.0, 'start' => '2026-10-01'];
    expect(LiftGoals::assess($g, 116.7, null, ['latest' => 116.7, 'slope_per_week' => -0.2], '2026-12-01')['verdict'])->toBe('no_trend')
        ->and(LiftGoals::assess($g, 116.7, null, ['latest' => null, 'slope_per_week' => null], '2026-12-01')['verdict'])->toBe('no_trend');
});

it('suggests a goal only when it is heavier than you lift now', function () {
    expect(LiftGoals::suggest(80.0, 8, 120.0, 2.5))->toBe(['kg' => 92.5, 'reps' => 8])
        ->and(LiftGoals::suggest(100.0, 8, 120.0, 2.5))->toBeNull();
});
