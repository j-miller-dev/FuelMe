<?php
declare(strict_types=1);

namespace App\Domain\Progress;

/**
 * The monthly "wrapped" story: a list of slides built ONLY from real numbers for the month (and last month, for comparison). Pure.
 *
 * Rules: a slide exists only when it has something true to say. Comparisons with last month appear only when they are IMPROVEMENTS (there is no
 * "you did worse" slide, and no streaks). Thresholds for an "improvement" are this app's own choice. A month with too little data makes no story.
 */
final class MonthlyRecap
{
    public const MIN_DAYS = 5;          // days with anything recorded before a story is worth making
    public const MIN_LOGGED = 7;        // logged food days before the diet slide shows
    public const MIN_NIGHTS = 10;       // recorded nights before the sleep slide shows
    public const VOLUME_UP_PCT = 5;
    public const SLEEP_UP_MIN = 10;

    public const TYPE_LABEL = ['bjj' => 'BJJ', 'hiit' => 'HIIT', 'norwegian_4x4' => 'Norwegian 4x4', 'lifting' => 'Lifting'];
    public const METRIC_LABEL = ['sleep' => 'Sleep on target', 'water' => 'Water on target', 'sun' => 'Got outside', 'vitd' => 'Vitamin D taken', 'creatine' => 'Creatine', 'weighed' => 'Weigh-ins', 'hiit' => 'HIIT days'];

    /**
     * @param list<array<string,mixed>> $cards Hevy session cards (SessionCard shape)
     * @return array{sessions:int,sets:int,reps:int,volume_kg:int,minutes:int,prs:list<array<string,mixed>>,pr_lifts:int,top_muscle:?string}
     */
    public static function lifting(array $cards): array
    {
        $o = ['sessions' => 0, 'sets' => 0, 'reps' => 0, 'volume_kg' => 0, 'minutes' => 0, 'prs' => [], 'pr_lifts' => 0, 'top_muscle' => null];
        $best = [];
        $mus = [];
        foreach ($cards as $c) {
            $o['sessions']++;
            $o['sets'] += (int) $c['sets'];
            $o['reps'] += (int) $c['reps'];
            $o['volume_kg'] += (int) $c['volume_kg'];
            $o['minutes'] += (int) ($c['minutes'] ?? 0);
            foreach ($c['muscles'] ?? [] as $m) {
                $mus[$m['muscle']] = ($mus[$m['muscle']] ?? 0) + (int) $m['sets'];
            }
            foreach ($c['rows'] ?? [] as $r) {
                if (empty($r['pr'])) {
                    continue;
                }
                $e = (float) ($r['e1rm'] ?? 0);
                if (! isset($best[$r['id']]) || $e > $best[$r['id']]['e1rm']) {
                    $h = $r['heaviest'] ?? $r['best'] ?? null;
                    $best[$r['id']] = ['id' => (string) $r['id'], 'title' => (string) $r['title'], 'kg' => $h['kg'] ?? null, 'reps' => $h['reps'] ?? null, 'e1rm' => $e, 'kinds' => $r['pr'], 'date' => (string) $c['date']];
                }
            }
        }
        usort($best, fn ($a, $b) => $b['e1rm'] <=> $a['e1rm']);
        $o['pr_lifts'] = count($best);
        $o['prs'] = array_slice($best, 0, 5);
        arsort($mus);
        $o['top_muscle'] = $mus ? (string) array_key_first($mus) : null;

        return $o;
    }

    /**
     * @param list<array{date:string,hits:array<string,?bool>,xp:int}> $days graded days (Consistency)
     * @return array{active:int,tracked:int,xp:int,bestWeek:int,logged:int,hit:array<string,int>}
     */
    public static function consistency(array $days): array
    {
        $hit = [];
        $active = $tracked = $xp = $logged = 0;
        $weeks = [];
        foreach ($days as $d) {
            $h = $d['hits'];
            $any = count(array_filter($h, fn ($v) => $v === true)) > 0;
            $known = count(array_filter($h, fn ($v) => $v !== null)) > 0;
            $known && $tracked++;
            if ($any) {
                $active++;
                $wk = date('Y-m-d', strtotime($d['date'] . ' -' . ((int) date('N', strtotime($d['date'])) - 1) . ' days'));
                $weeks[$wk] = ($weeks[$wk] ?? 0) + 1;
            }
            ($h['kcal'] ?? null) !== null && $logged++;
            $xp += (int) $d['xp'];
            foreach ($h as $k => $v) {
                $v === true && $hit[$k] = ($hit[$k] ?? 0) + 1;
            }
        }

        return ['active' => $active, 'tracked' => $tracked, 'xp' => $xp, 'bestWeek' => $weeks ? max($weeks) : 0, 'logged' => $logged, 'hit' => $hit];
    }

    /** @param list<int|float> $v */
    public static function avg(array $v): ?int
    {
        return $v ? (int) round(array_sum($v) / count($v)) : null;
    }

    public static function hm(int $min): string
    {
        return intdiv($min, 60) . 'h ' . str_pad((string) ($min % 60), 2, '0', STR_PAD_LEFT) . 'm';
    }

    /**
     * @param array<string,mixed> $in month, partial, cards, prevCards, goals, days, prevDays, nights, prevNights, workouts (list of {type,minutes}), prevMonthLabel
     * @return array{month:string,label:string,partial:bool,empty:bool,slides:list<array<string,mixed>>}
     */
    public static function build(array $in): array
    {
        $month = (string) $in['month'];
        $label = date('F', strtotime($month . '-01'));
        $partial = (bool) ($in['partial'] ?? false);
        $prevLabel = (string) ($in['prevLabel'] ?? 'last month');

        $L = self::lifting($in['cards'] ?? []);
        $LP = self::lifting($in['prevCards'] ?? []);
        $C = self::consistency($in['days'] ?? []);
        $CP = self::consistency($in['prevDays'] ?? []);
        $nights = array_values($in['nights'] ?? []);
        $prevNights = array_values($in['prevNights'] ?? []);
        $sleepAvg = count($nights) >= self::MIN_NIGHTS ? self::avg($nights) : null;
        $sleepPrev = count($prevNights) >= self::MIN_NIGHTS ? self::avg($prevNights) : null;

        // Sessions: lifting from Hevy (or hand-logged, whichever shows more, never both added), everything else from done workout rows.
        $by = [];
        $minutes = 0;
        $liftRows = 0;
        $liftMin = 0;
        foreach ($in['workouts'] ?? [] as $w) {
            if ($w['type'] === 'lifting') {
                $liftRows++;
                $liftMin += (int) ($w['minutes'] ?? 0);
            } else {
                $by[$w['type']] = ($by[$w['type']] ?? 0) + 1;
                $minutes += (int) ($w['minutes'] ?? 0);
            }
        }
        $lifts = max($L['sessions'], $liftRows);
        $lifts > 0 && $by = ['lifting' => $lifts] + $by;
        $minutes += $L['sessions'] >= $liftRows ? $L['minutes'] : $liftMin;
        $sessions = array_sum($by);
        $prevSessions = $LP['sessions'] + (int) ($in['prevOtherSessions'] ?? 0);

        $dataDays = max($C['tracked'], $C['active']);
        if ($dataDays < self::MIN_DAYS && $sessions === 0 && $L['sessions'] === 0) {
            return ['month' => $month, 'label' => $label, 'partial' => $partial, 'empty' => true, 'slides' => []];
        }

        $s = [];
        $s[] = ['kind' => 'intro', 'title' => $partial ? "{$label} so far" : "Your {$label}", 'big' => ['text' => (string) $dataDays], 'sub' => $dataDays === 1 ? 'day with something recorded' : 'days with something recorded', 'items' => [], 'art' => 'training-day'];

        if ($L['volume_kg'] > 0) {
            $t = $L['volume_kg'] / 1000;
            $items = [['label' => 'Sessions', 'value' => (string) $L['sessions']], ['label' => 'Sets', 'value' => (string) $L['sets']], ['label' => 'Reps', 'value' => number_format($L['reps'])]];
            $L['top_muscle'] && $items[] = ['label' => 'Most worked', 'value' => ucwords(str_replace('_', ' ', $L['top_muscle']))];
            $s[] = ['kind' => 'volume', 'title' => 'Total weight moved', 'big' => ['value' => round($t, $t < 10 ? 1 : 0), 'decimals' => $t < 10 ? 1 : 0, 'suffix' => ' tonnes'], 'sub' => 'Weight times reps over your working sets.', 'items' => $items, 'art' => 'resistance'];
        }

        if ($L['prs']) {
            $s[] = ['kind' => 'prs', 'title' => $L['pr_lifts'] === 1 ? 'A new personal best' : 'New personal bests', 'big' => ['value' => $L['pr_lifts'], 'decimals' => 0, 'suffix' => $L['pr_lifts'] === 1 ? ' lift' : ' lifts'],
                'sub' => 'Beat everything you logged before.',
                'items' => array_map(fn ($p) => ['label' => $p['title'], 'value' => $p['kg'] !== null ? rtrim(rtrim(number_format((float) $p['kg'], 1), '0'), '.') . ' kg x ' . $p['reps'] : 'new best', 'id' => $p['id'], 'note' => 'est. 1RM ' . round($p['e1rm']) . ' kg'], $L['prs']), 'art' => null];
        }

        if ($in['goals'] ?? []) {
            $n = count($in['goals']);
            $s[] = ['kind' => 'goals', 'title' => $n === 1 ? 'Goal reached' : 'Goals reached', 'big' => ['value' => $n, 'decimals' => 0, 'suffix' => $n === 1 ? ' goal' : ' goals'], 'sub' => 'You hit these in real sets, not estimates.',
                'items' => array_map(fn ($g) => ['label' => $g['title'], 'value' => rtrim(rtrim(number_format((float) $g['kg'], 1), '0'), '.') . ' kg x ' . $g['reps']], $in['goals']), 'art' => 'phase-3'];
        }

        if ($sessions > 0) {
            $items = [];
            foreach ($by as $type => $n) {
                $items[] = ['label' => self::TYPE_LABEL[$type] ?? ucwords(str_replace('_', ' ', (string) $type)), 'value' => (string) $n];
            }
            $minutes > 0 && $items[] = ['label' => 'Time training', 'value' => self::hm($minutes)];
            $s[] = ['kind' => 'sessions', 'title' => 'Sessions done', 'big' => ['value' => $sessions, 'decimals' => 0, 'suffix' => $sessions === 1 ? ' session' : ' sessions'], 'sub' => 'Showing up counts.', 'items' => $items, 'art' => isset($by['bjj']) ? 'bjj' : (isset($by['norwegian_4x4']) ? 'norwegian' : (isset($by['hiit']) ? 'hiit' : 'resistance'))];
        }

        if ($C['active'] > 0) {
            $items = [['label' => 'Best week', 'value' => $C['bestWeek'] . ($C['bestWeek'] === 1 ? ' day' : ' days')], ['label' => 'XP earned', 'value' => '+' . $C['xp']]];
            foreach (['water', 'sleep', 'sun', 'vitd', 'creatine', 'hiit'] as $k) {
                ($C['hit'][$k] ?? 0) > 0 && $items[] = ['label' => self::METRIC_LABEL[$k], 'value' => $C['hit'][$k] . ($C['hit'][$k] === 1 ? ' day' : ' days')];
            }
            $s[] = ['kind' => 'consistency', 'title' => 'Days you showed up', 'big' => ['value' => $C['active'], 'decimals' => 0, 'suffix' => $C['active'] === 1 ? ' day' : ' days'], 'sub' => 'Days where you hit at least one of your own markers.', 'items' => $items, 'art' => 'training-day'];
        }

        if ($C['logged'] >= self::MIN_LOGGED) {
            $p = $C['hit']['protein'] ?? 0;
            $s[] = ['kind' => 'diet', 'title' => 'Protein on target', 'big' => ['value' => $p, 'decimals' => 0, 'suffix' => ' of ' . $C['logged'] . ' days'], 'sub' => 'Out of the days you logged your food.',
                'items' => [['label' => 'Calories on target', 'value' => ($C['hit']['kcal'] ?? 0) . ' days'], ['label' => 'Carbs on target', 'value' => ($C['hit']['carbs'] ?? 0) . ' days'], ['label' => 'Days logged', 'value' => (string) $C['logged']]], 'art' => null];
        }

        if ($sleepAvg !== null) {
            $items = [['label' => 'Nights recorded', 'value' => (string) count($nights)]];
            $good = (int) ($C['hit']['sleep'] ?? 0);
            $good > 0 && $items[] = ['label' => 'Nights on your target', 'value' => (string) $good];
            $sleepPrev !== null && $sleepAvg - $sleepPrev >= self::SLEEP_UP_MIN && $items[] = ['label' => 'vs ' . $prevLabel, 'value' => '+' . ($sleepAvg - $sleepPrev) . ' min'];
            $s[] = ['kind' => 'sleep', 'title' => 'Average sleep', 'big' => ['text' => self::hm($sleepAvg)], 'sub' => 'Per night, from your watch.', 'items' => $items, 'art' => null];
        }

        // Improvement markers: only things that went UP by a real margin. Nothing is said about things that did not.
        $imp = [];
        if ($LP['volume_kg'] > 0 && $L['volume_kg'] > 0) {
            $pct = (int) round(($L['volume_kg'] / $LP['volume_kg'] - 1) * 100);
            $pct >= self::VOLUME_UP_PCT && $imp[] = ['label' => 'Weight moved', 'value' => "+{$pct}%", 'note' => "vs {$prevLabel}"];
        }
        $sessions - $prevSessions >= 2 && $prevSessions > 0 && $imp[] = ['label' => 'Sessions', 'value' => '+' . ($sessions - $prevSessions), 'note' => "vs {$prevLabel}"];
        $C['active'] - $CP['active'] >= 2 && $CP['active'] > 0 && $imp[] = ['label' => 'Active days', 'value' => '+' . ($C['active'] - $CP['active']), 'note' => "vs {$prevLabel}"];
        if ($C['logged'] >= self::MIN_LOGGED && $CP['logged'] >= self::MIN_LOGGED) {
            $d = ($C['hit']['protein'] ?? 0) - ($CP['hit']['protein'] ?? 0);
            $d >= 2 && $imp[] = ['label' => 'Protein-on-target days', 'value' => "+{$d}", 'note' => "vs {$prevLabel}"];
        }
        $sleepPrev !== null && $sleepAvg !== null && $sleepAvg - $sleepPrev >= self::SLEEP_UP_MIN && $imp[] = ['label' => 'Average sleep', 'value' => '+' . ($sleepAvg - $sleepPrev) . ' min', 'note' => "vs {$prevLabel}"];
        if ($imp) {
            $s[] = ['kind' => 'improved', 'title' => 'What got better', 'big' => ['value' => count($imp), 'decimals' => 0, 'suffix' => count($imp) === 1 ? ' thing' : ' things'], 'sub' => "Compared with {$prevLabel}.", 'items' => $imp, 'art' => 'phase-1'];
        }

        $out = [];
        $L['volume_kg'] > 0 && $out[] = ['label' => 'Weight moved', 'value' => round($L['volume_kg'] / 1000, 1) . ' t'];
        $L['pr_lifts'] > 0 && $out[] = ['label' => 'Personal bests', 'value' => (string) $L['pr_lifts']];
        $C['active'] > 0 && $out[] = ['label' => 'Days showed up', 'value' => (string) $C['active']];
        $sessions > 0 && $out[] = ['label' => 'Sessions', 'value' => (string) $sessions];
        $s[] = ['kind' => 'outro', 'title' => $partial ? "That's {$label} so far" : "That's {$label}", 'big' => ['text' => $partial ? 'Still going' : 'Well done'], 'sub' => $partial ? 'This is a live preview. The final recap is made on the 1st.' : 'Every number here is something you actually did.', 'items' => $out, 'art' => 'training-day'];

        return ['month' => $month, 'label' => $label, 'partial' => $partial, 'empty' => false, 'slides' => $s];
    }
}
