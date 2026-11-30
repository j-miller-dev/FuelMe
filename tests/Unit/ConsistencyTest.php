<?php

use App\Domain\Progress\Consistency;

function craw(array $o = []): array
{
    return $o + ['logged' => true, 'kcal' => ['e' => 2500, 't' => 2500], 'protein' => ['e' => 170, 't' => 170], 'carbs' => ['e' => 300, 't' => 300], 'hits' => ['kcal' => true, 'protein' => true, 'carbs' => true],
        'sleepMin' => 480, 'sleepTargetMin' => 480, 'waterMl' => 2600, 'waterTargetMl' => 2600, 'sessions' => 1, 'hiit' => 0, 'sun' => false, 'vitd' => false, 'creatine' => false, 'weighed' => false];
}

it('hits the things you did and leaves the rest as no data, never a miss', function () {
    $g = Consistency::grade(craw(['sun' => true]));
    expect($g['hits']['kcal'])->toBeTrue()->and($g['hits']['sun'])->toBeTrue()->and($g['hits']['sessions'])->toBeTrue()
        ->and($g['hits']['hiit'])->toBeNull()->and($g['hits']['vitd'])->toBeNull();
});

it('treats a day with too little food logged as no data for macros', function () {
    $g = Consistency::grade(craw(['logged' => false, 'hits' => null]));
    expect($g['hits']['kcal'])->toBeNull()->and($g['hits']['protein'])->toBeNull()->and($g['levels']['kcal'])->toBe(0)->and($g['hits']['sleep'])->toBeTrue();
});

it('counts sleep as enough from 90% of your target, and water only at the target', function () {
    expect(Consistency::grade(craw(['sleepMin' => 432]))['hits']['sleep'])->toBeTrue()
        ->and(Consistency::grade(craw(['sleepMin' => 400]))['hits']['sleep'])->toBeFalse()
        ->and(Consistency::grade(craw(['sleepMin' => null]))['hits']['sleep'])->toBeNull()
        ->and(Consistency::grade(craw(['waterMl' => 2599]))['hits']['water'])->toBeFalse()
        ->and(Consistency::grade(craw(['waterMl' => 0]))['hits']['water'])->toBeNull();
});

it('shades "at least" things by how close you got', function () {
    expect(Consistency::atLeast(170, 170))->toBe(4)->and(Consistency::atLeast(200, 170))->toBe(4)->and(Consistency::atLeast(150, 170))->toBe(3)
        ->and(Consistency::atLeast(110, 170))->toBe(2)->and(Consistency::atLeast(50, 170))->toBe(1)->and(Consistency::atLeast(0, 170))->toBe(0);
});

it('shades "close to" things by distance in either direction, never 0 once logged', function () {
    expect(Consistency::twoSided(2500, 2500))->toBe(4)->and(Consistency::twoSided(2600, 2500))->toBe(4)->and(Consistency::twoSided(2700, 2500))->toBe(3)
        ->and(Consistency::twoSided(2300, 2500))->toBe(3)->and(Consistency::twoSided(2900, 2500))->toBe(2)->and(Consistency::twoSided(4000, 2500))->toBe(1);
});

it('gives two sessions the top shade and one session a strong one', function () {
    expect(Consistency::grade(craw(['sessions' => 2]))['levels']['sessions'])->toBe(4)->and(Consistency::grade(craw(['sessions' => 1]))['levels']['sessions'])->toBe(3)->and(Consistency::grade(craw(['sessions' => 0]))['levels']['sessions'])->toBe(0);
});

it('pays XP per thing hit, and food logged itself pays nothing', function () {
    $hits = Consistency::grade(craw(['sun' => true, 'hiit' => 1]))['hits'];
    expect(Consistency::xp($hits))->toBe(8)   // kcal protein carbs sleep water sessions hiit sun
        ->and(Consistency::xp(Consistency::grade(craw(['logged' => false, 'hits' => null, 'sleepMin' => null, 'waterMl' => 0, 'sessions' => 0]))['hits']))->toBe(0);
});

it('levels up on a triangular ladder and never goes down', function () {
    expect(Consistency::level(0))->toMatchArray(['level' => 1, 'into' => 0, 'need' => 40])
        ->and(Consistency::level(39)['level'])->toBe(1)->and(Consistency::level(40)['level'])->toBe(2)
        ->and(Consistency::level(120)['level'])->toBe(3)->and(Consistency::level(240)['level'])->toBe(4)
        ->and(Consistency::level(60))->toMatchArray(['level' => 2, 'into' => 20, 'need' => 80, 'pct' => 25]);
    $prev = 0;
    foreach (range(0, 3000, 7) as $xp) {
        $l = Consistency::level($xp)['level'];
        expect($l)->toBeGreaterThanOrEqual($prev);
        $prev = $l;
    }
});
