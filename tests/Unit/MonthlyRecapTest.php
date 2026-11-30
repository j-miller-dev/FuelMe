<?php

use App\Domain\Progress\MonthlyRecap;

function rcard(string $date, int $vol, array $rows = [], int $min = 60): array
{
    return ['date' => $date, 'sets' => 10, 'reps' => 80, 'volume_kg' => $vol, 'minutes' => $min, 'muscles' => [['muscle' => 'chest', 'sets' => 6, 'pct' => 60], ['muscle' => 'triceps', 'sets' => 4, 'pct' => 40]], 'rows' => $rows];
}
function rrow(string $id, string $title, float $kg, int $reps, float $e1, array $pr = ['heaviest']): array
{
    return ['id' => $id, 'title' => $title, 'pr' => $pr, 'e1rm' => $e1, 'heaviest' => ['kg' => $kg, 'reps' => $reps], 'best' => ['kg' => $kg, 'reps' => $reps]];
}
function rday(string $date, array $hits, int $xp = 0): array
{
    return ['date' => $date, 'hits' => $hits + ['kcal' => null, 'protein' => null, 'carbs' => null, 'sleep' => null, 'water' => null, 'sessions' => null, 'hiit' => null, 'sun' => null, 'vitd' => null, 'creatine' => null, 'weighed' => null], 'xp' => $xp];
}
function rdays(int $n, array $hits, string $from = '2026-11-01'): array
{
    return array_map(fn ($i) => rday(date('Y-m-d', strtotime($from . " +{$i} days")), $hits, count(array_filter($hits))), range(0, $n - 1));
}
function kinds(array $r): array
{
    return array_column($r['slides'], 'kind');
}

it('totals lifting and keeps the best PR per lift', function () {
    $l = MonthlyRecap::lifting([
        rcard('2026-11-03', 5000, [rrow('a', 'Bench Press', 80, 5, 93.3)]),
        rcard('2026-11-10', 6200, [rrow('a', 'Bench Press', 85, 5, 99.2), rrow('b', 'Squat', 120, 3, 132.0), ['id' => 'c', 'title' => 'Row', 'pr' => [], 'e1rm' => 70]]),
    ]);
    expect($l['sessions'])->toBe(2)->and($l['volume_kg'])->toBe(11200)->and($l['pr_lifts'])->toBe(2)->and($l['prs'][0]['title'])->toBe('Squat')
        ->and($l['prs'][1]['kg'])->toEqual(85)->and($l['top_muscle'])->toBe('chest');
});

it('counts active days, the best week and hits per metric', function () {
    $days = [rday('2026-11-02', ['protein' => true, 'kcal' => true], 2), rday('2026-11-03', ['protein' => false, 'kcal' => true]), rday('2026-11-04', ['sleep' => true], 1), rday('2026-11-10', ['water' => true], 1), rday('2026-11-11', [])];
    $c = MonthlyRecap::consistency($days);
    expect($c['active'])->toBe(4)->and($c['tracked'])->toBe(4)->and($c['bestWeek'])->toBe(3)->and($c['xp'])->toBe(4)->and($c['logged'])->toBe(2)->and($c['hit']['protein'])->toBe(1);
});

it('makes no story from an almost empty month', function () {
    $r = MonthlyRecap::build(['month' => '2026-11', 'days' => rdays(2, ['sun' => true])]);
    expect($r['empty'])->toBeTrue()->and($r['slides'])->toBe([]);
});

it('builds only the slides that have something real to say', function () {
    $r = MonthlyRecap::build(['month' => '2026-11', 'days' => rdays(8, ['water' => true])]);
    expect(kinds($r))->toBe(['intro', 'consistency', 'outro']);   // no lifting, diet, sleep, goals or improvements
});

it('shows volume, PRs, goals, sessions, diet and sleep when they exist', function () {
    $days = rdays(12, ['kcal' => true, 'protein' => true, 'carbs' => false, 'sleep' => true]);
    $r = MonthlyRecap::build(['month' => '2026-11', 'cards' => [rcard('2026-11-03', 12000, [rrow('a', 'Bench Press', 80, 5, 93.3)])], 'days' => $days,
        'goals' => [['title' => 'Bench Press', 'kg' => 80.0, 'reps' => 5, 'date' => '2026-11-03']], 'nights' => array_fill(0, 12, 450), 'workouts' => [['type' => 'bjj', 'minutes' => 90]]]);
    expect(kinds($r))->toBe(['intro', 'volume', 'prs', 'goals', 'sessions', 'consistency', 'diet', 'sleep', 'outro']);
    $vol = $r['slides'][1];
    expect($vol['big']['value'])->toBe(12.0)->and($vol['big']['decimals'])->toBe(0);
    $diet = collect($r['slides'])->firstWhere('kind', 'diet');
    expect($diet['big']['value'])->toBe(12)->and($diet['big']['suffix'])->toBe(' of 12 days');
    $sess = collect($r['slides'])->firstWhere('kind', 'sessions');
    expect($sess['big']['value'])->toBe(2)->and($sess['art'])->toBe('bjj');
});

it('does not double count a lifting session that is in both Hevy and the workout rows', function () {
    $r = MonthlyRecap::build(['month' => '2026-11', 'days' => rdays(8, ['water' => true]), 'cards' => [rcard('2026-11-03', 5000)], 'workouts' => [['type' => 'lifting', 'minutes' => 60]]]);
    expect(collect($r['slides'])->firstWhere('kind', 'sessions')['big']['value'])->toBe(1);
});

it('says what improved, and stays silent about what did not', function () {
    $base = ['month' => '2026-11', 'prevLabel' => 'October', 'days' => rdays(10, ['kcal' => true, 'protein' => true, 'water' => true]), 'prevDays' => rdays(8, ['kcal' => true, 'protein' => false], '2026-10-01'),
        'cards' => [rcard('2026-11-03', 12000)], 'prevCards' => [rcard('2026-10-03', 10000)], 'nights' => array_fill(0, 12, 470), 'prevNights' => array_fill(0, 12, 440)];
    $imp = collect(MonthlyRecap::build($base)['slides'])->firstWhere('kind', 'improved');
    $labels = array_column($imp['items'], 'label');
    expect($labels)->toContain('Weight moved')->toContain('Average sleep')->toContain('Protein-on-target days')->toContain('Active days');
    expect(collect($imp['items'])->firstWhere('label', 'Weight moved')['value'])->toBe('+20%');

    // Worse than last month: no improvement slide at all, and nothing that says "down".
    $worse = ['month' => '2026-11', 'days' => rdays(8, ['water' => true]), 'prevDays' => rdays(20, ['water' => true], '2026-10-01'), 'cards' => [rcard('2026-11-03', 5000)], 'prevCards' => [rcard('2026-10-03', 10000)]];
    $r = MonthlyRecap::build($worse);
    expect(kinds($r))->not->toContain('improved');
    $vals = array_merge(...array_map(fn ($sl) => array_column($sl['items'], 'value'), $r['slides']));
    expect(array_filter($vals, fn ($v) => str_starts_with((string) $v, '-')))->toBe([]);
});

it('needs enough logged days and nights before diet and sleep appear', function () {
    $r = MonthlyRecap::build(['month' => '2026-11', 'days' => rdays(6, ['kcal' => true, 'protein' => true, 'water' => true]), 'nights' => array_fill(0, 9, 480)]);
    expect(kinds($r))->not->toContain('diet')->not->toContain('sleep');
});

it('labels a month in progress as a preview', function () {
    $r = MonthlyRecap::build(['month' => '2026-12', 'partial' => true, 'days' => rdays(6, ['water' => true], '2026-12-01')]);
    expect($r['slides'][0]['title'])->toBe('December so far')->and(end($r['slides'])['sub'])->toContain('live preview');
});
