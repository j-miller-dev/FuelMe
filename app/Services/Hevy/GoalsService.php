<?php

namespace App\Services\Hevy;

use App\Domain\Training\LiftGoals;
use App\Domain\Training\Progression;
use App\Domain\Training\Strength;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Your lift goals and the 3 and 6 month "where you could be" ladders, from YOUR logged sets. Read-only on Hevy data. */
class GoalsService
{
    public const HORIZONS = [13 => '3 months', 26 => '6 months'];

    public function __construct(private ProgressionService $progression) {}

    /** @return array<string,mixed> */
    public function card(User $user, array $ctx, string $id, string $title): array
    {
        $h = Strength::history($ctx['train'], $id);
        $step = $this->progression->step($ctx, $id, $title)['kg'];
        $proj = Progression::projection($h, null, $step, null);
        $usable = in_array($proj['status'], ['ok', 'noisy'], true) && $proj['latest'] !== null && $proj['slope_per_week'] !== null;
        $best = $h ? max(array_column($h, 'e1rm')) : null;
        $last = $h ? $h[count($h) - 1] : null;

        $predictions = [];
        if ($usable) {
            foreach (self::HORIZONS as $w => $label) {
                $r = LiftGoals::e1rmAt((float) $proj['latest'], (float) $proj['slope_per_week'], $w);
                $predictions[] = ['weeks' => $w, 'label' => $label, 'e1rm_low' => $r['low'], 'e1rm_high' => $r['high'], 'ladder' => LiftGoals::ladder($r['low'], $r['high'], $step)];
            }
        }

        $row = DB::table('lift_goals')->where('user_id', $user->id)->where('template_id', $id)->first();
        $goal = null;
        if ($row) {
            $g = ['kg' => (float) $row->target_kg, 'reps' => (int) $row->target_reps, 'date' => $row->target_date ? (string) $row->target_date : null, 'baseline_e1rm' => $row->baseline_e1rm !== null ? (float) $row->baseline_e1rm : null, 'start' => (string) $row->start_date];
            $reached = LiftGoals::reachedOn($ctx['all'], $id, $g['kg'], $g['reps']);
            $goal = $g + LiftGoals::assess($g, $best, $reached, ['latest' => $proj['latest'], 'slope_per_week' => $proj['slope_per_week']], $ctx['today']);
        }

        $suggest = null;
        if (! $goal && $usable && $last) {
            $suggest = LiftGoals::suggest((float) $last['kg'], (int) $last['reps'], $predictions[0]['e1rm_high'], $step);
            $suggest = $suggest ? $suggest + ['date' => date('Y-m-d', strtotime($ctx['today'] . ' +13 weeks'))] : null;
        }

        return ['id' => $id, 'title' => $title, 'sessions' => count($h), 'step_kg' => $step, 'best_e1rm' => $best, 'last' => $last ? ['kg' => $last['kg'], 'reps' => $last['reps'], 'date' => $last['date']] : null,
            'trend' => ['status' => $proj['status'], 'slope_per_week' => $proj['slope_per_week'], 'note' => $proj['note']], 'predictions' => $predictions, 'goal' => $goal, 'suggest' => $suggest];
    }

    /** @return array<string,mixed> */
    public function board(User $user): array
    {
        $ctx = $this->progression->context($user);
        $titles = [];
        $recent = date('Y-m-d', strtotime($ctx['today'] . ' -365 days'));
        foreach (array_reverse($ctx['train']) as $s) {
            if ($s['date'] < $recent) {
                continue;
            }
            foreach ($s['exercises'] as $ex) {
                $titles[(string) $ex['id']] ??= $ex['title'];
            }
        }
        $goalRows = DB::table('lift_goals')->where('user_id', $user->id)->get()->keyBy('template_id');
        foreach ($goalRows as $tid => $g) {
            $titles[(string) $tid] ??= $g->title;
        }

        $active = $reached = $lifts = [];
        foreach ($titles as $id => $title) {
            $c = $this->card($user, $ctx, (string) $id, (string) $title);
            if ($c['goal']) {
                $c['goal']['status'] === 'reached' ? $reached[] = $c : $active[] = $c;
            } elseif ($c['predictions']) {
                $lifts[] = $c;
            }
        }
        usort($active, fn ($a, $b) => ($b['goal']['progress_pct'] ?? 0) <=> ($a['goal']['progress_pct'] ?? 0));
        usort($reached, fn ($a, $b) => strcmp($b['goal']['reached_on'], $a['goal']['reached_on']));
        usort($lifts, fn ($a, $b) => strcmp($b['last']['date'] ?? '', $a['last']['date'] ?? ''));

        return ['active' => $active, 'reached' => $reached, 'lifts' => array_slice($lifts, 0, 30),
            'notes' => ['Predictions extend YOUR OWN trend in estimated 1RM as a range (half the trend to the full trend). Gains are capped at 4% per 4 weeks for 8 weeks, then 2% per 4 weeks, because progress slows down.', 'Weights at each rep count run the Epley estimate backwards with 1 rep in reserve and round down to your smallest jump. They are estimates for a good day, not a prescription or a promise, and they are not the rules of any program.', 'A goal counts as reached only when you log a real working set at that weight and reps.']];
    }

    /** @return string|null an error message, or null when saved */
    public function save(User $user, string $id, string $title, float $kg, int $reps, ?string $date): ?string
    {
        $ctx = $this->progression->context($user);
        if (LiftGoals::reachedOn($ctx['all'], $id, $kg, $reps) !== null) {
            return 'You have already lifted that in your logged sets. Set one a step higher.';
        }
        $h = Strength::history($ctx['train'], $id);
        $baseline = $h ? max(array_column($h, 'e1rm')) : null;
        DB::table('lift_goals')->updateOrInsert(['user_id' => $user->id, 'template_id' => $id], ['title' => mb_substr($title, 0, 160), 'target_kg' => round($kg * 4) / 4, 'target_reps' => $reps, 'target_date' => $date, 'baseline_e1rm' => $baseline, 'start_date' => $ctx['today'], 'updated_at' => now(), 'created_at' => now()]);

        return null;
    }

    public function clear(User $user, string $id): void
    {
        DB::table('lift_goals')->where('user_id', $user->id)->where('template_id', $id)->delete();
    }

    /** Goals reached in your logged sets, for the Today achievements card. @return list<array{id:string,title:string,kg:float,reps:int,date:string}> */
    public function reachedGoals(User $user, array $all): array
    {
        $out = [];
        foreach (DB::table('lift_goals')->where('user_id', $user->id)->get() as $g) {
            $d = LiftGoals::reachedOn($all, (string) $g->template_id, (float) $g->target_kg, (int) $g->target_reps);
            if ($d !== null) {
                $out[] = ['id' => (string) $g->template_id, 'title' => (string) $g->title, 'kg' => (float) $g->target_kg, 'reps' => (int) $g->target_reps, 'date' => $d];
            }
        }

        return $out;
    }
}
