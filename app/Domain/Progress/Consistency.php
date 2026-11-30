<?php
declare(strict_types=1);

namespace App\Domain\Progress;

/**
 * The year grid: how a day went on each thing you track, as a hit/miss and a 0-4 shade, plus XP and level. Pure.
 *
 * Deliberately gentle: a day with no data is "no data" (never a miss), there is no streak and nothing ever decays, XP only goes up.
 * XP = the number of things you hit that day (food logged is the gateway and does not count itself). The level steps are this app's own
 * choice (ASSUMPTION): level L starts at 20 x L x (L-1) XP. Thresholds such as "sleep 90% of your target" are everyday standards, not science.
 */
final class Consistency
{
    public const METRICS = ['kcal', 'protein', 'carbs', 'sleep', 'water', 'sessions', 'hiit', 'sun', 'vitd', 'creatine', 'weighed'];

    public const SLEEP_OK = 0.9;

    public const XP_STEP = 20;

    /**
     * @param array<string,mixed> $raw {logged:bool, kcal:?{e,t}, protein, carbs (same), sleepMin:?int, sleepTargetMin:int, waterMl:?int, waterTargetMl:int,
     *                                  sessions:int, hiit:int, sun:bool, vitd:bool, creatine:bool, weighed:bool, hits:?{kcal,protein,carbs}}
     * @return array{hits:array<string,?bool>,levels:array<string,int>}
     */
    public static function grade(array $raw): array
    {
        $logged = (bool) ($raw['logged'] ?? false);
        $h = $raw['hits'] ?? null;
        $hits = [
            'kcal' => $logged && $h ? (bool) $h['kcal'] : null,
            'protein' => $logged && $h ? (bool) $h['protein'] : null,
            'carbs' => $logged && $h ? (bool) $h['carbs'] : null,
            'sleep' => isset($raw['sleepMin']) ? $raw['sleepMin'] >= self::SLEEP_OK * max(1, (int) $raw['sleepTargetMin']) : null,
            'water' => ($raw['waterMl'] ?? 0) > 0 ? $raw['waterMl'] >= max(1, (int) $raw['waterTargetMl']) : null,
            'sessions' => ($raw['sessions'] ?? 0) >= 1 ? true : null,
            'hiit' => ($raw['hiit'] ?? 0) >= 1 ? true : null,
            'sun' => ($raw['sun'] ?? false) ? true : null,
            'vitd' => ($raw['vitd'] ?? false) ? true : null,
            'creatine' => ($raw['creatine'] ?? false) ? true : null,
            'weighed' => ($raw['weighed'] ?? false) ? true : null,
        ];
        $lv = [
            'kcal' => $logged && $raw['kcal'] ? self::twoSided($raw['kcal']['e'], $raw['kcal']['t']) : 0,
            'protein' => $logged && $raw['protein'] ? self::atLeast($raw['protein']['e'], $raw['protein']['t']) : 0,
            'carbs' => $logged && $raw['carbs'] ? self::twoSided($raw['carbs']['e'], $raw['carbs']['t']) : 0,
            'sleep' => isset($raw['sleepMin']) ? self::atLeast((float) $raw['sleepMin'], (float) $raw['sleepTargetMin']) : 0,
            'water' => ($raw['waterMl'] ?? 0) > 0 ? self::atLeast((float) $raw['waterMl'], (float) $raw['waterTargetMl']) : 0,
            'sessions' => ($raw['sessions'] ?? 0) >= 2 ? 4 : (($raw['sessions'] ?? 0) === 1 ? 3 : 0),
            'hiit' => ($raw['hiit'] ?? 0) >= 1 ? 4 : 0,
            'sun' => ($raw['sun'] ?? false) ? 4 : 0,
            'vitd' => ($raw['vitd'] ?? false) ? 4 : 0,
            'creatine' => ($raw['creatine'] ?? false) ? 4 : 0,
            'weighed' => ($raw['weighed'] ?? false) ? 4 : 0,
        ];

        return ['hits' => $hits, 'levels' => $lv];
    }

    /** Shade for "at least the target" things (protein, sleep, water): 4 = target met. */
    public static function atLeast(float $got, float $target): int
    {
        if ($target <= 0 || $got <= 0) {
            return 0;
        }
        $r = $got / $target;

        return $r >= 1 ? 4 : ($r >= 0.85 ? 3 : ($r >= 0.6 ? 2 : 1));
    }

    /** Shade for "close to the target" things (calories, carbs): 4 = within 5%. A day with some food logged is never shade 0. */
    public static function twoSided(float $got, float $target): int
    {
        if ($target <= 0) {
            return 0;
        }
        $d = abs($got - $target) / $target;

        return $d <= 0.05 ? 4 : ($d <= 0.10 ? 3 : ($d <= 0.20 ? 2 : 1));
    }

    /** XP a day is worth: how many of your tracked things you hit (food logged itself is not one). @param array<string,?bool> $hits */
    public static function xp(array $hits): int
    {
        return count(array_filter(array_intersect_key($hits, array_flip(self::METRICS)), fn ($v) => $v === true));
    }

    /** @return array{level:int,into:int,need:int,pct:int,xp:int} */
    public static function level(int $xp): array
    {
        $xp = max(0, $xp);
        $l = 1;
        while ($xp >= self::XP_STEP * ($l + 1) * $l) {
            $l++;
        }
        $from = self::XP_STEP * $l * ($l - 1);
        $to = self::XP_STEP * ($l + 1) * $l;

        return ['level' => $l, 'into' => $xp - $from, 'need' => $to - $from, 'pct' => (int) floor(($xp - $from) / ($to - $from) * 100), 'xp' => $xp];
    }
}
