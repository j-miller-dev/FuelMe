<?php

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Bench Press (template BP1), one session per call; sets are [kg, reps]. Direct rows so the file runs on its own. */
function goalSeed($u, string $date, array $sets, string $tpl = 'BP1', string $title = 'Bench Press'): void
{
    DB::table('hevy_connections')->updateOrInsert(['user_id' => $u->id], ['api_key' => 'x', 'created_at' => now(), 'updated_at' => now()]);
    DB::table('hevy_templates')->updateOrInsert(['user_id' => $u->id, 'template_id' => $tpl], ['title' => $title, 'muscle' => 'chest', 'secondary' => json_encode([])]);
    $w = DB::table('hevy_workouts')->insertGetId(['user_id' => $u->id, 'hevy_id' => 'g-' . $date . $tpl, 'title' => 'Push', 'start_at' => $date . ' 02:00:00', 'end_at' => $date . ' 02:40:00', 'local_date' => $date, 'minutes' => 40, 'created_at' => now(), 'updated_at' => now()]);
    foreach ($sets as $i => $s) {
        DB::table('hevy_sets')->insert(['hevy_workout_id' => $w, 'exercise_index' => 0, 'template_id' => $tpl, 'exercise_title' => $title, 'set_index' => $i, 'type' => $s[2] ?? 'normal', 'weight_kg' => $s[0], 'reps' => $s[1]]);
    }
}

function risingBench($u): void
{
    foreach (['2026-10-06' => 80, '2026-10-13' => 80, '2026-10-20' => 82.5, '2026-10-27' => 82.5, '2026-11-03' => 85, '2026-11-10' => 85, '2026-11-17' => 87.5] as $d => $kg) {
        goalSeed($u, $d, [[$kg, 8]]);
    }
}

beforeEach(fn () => Carbon::setTestNow(Carbon::parse('2026-11-24 10:00:00', 'Australia/Melbourne')));
afterEach(fn () => Carbon::setTestNow());

it('needs a login', function () {
    $this->get('/lifting/goals')->assertRedirect('/login');
    $this->put('/lifting/exercise/BP1/goal', [])->assertRedirect('/login');
});

it('predicts 3 and 6 months as ranges and suggests a goal when the trend is upward', function () {
    $u = loggedInUser();
    risingBench($u);
    $this->actingAs($u)->get('/lifting/exercise/BP1')->assertInertia(fn ($p) => $p->component('Exercise')
        ->where('exercise.goal_card.trend.status', 'ok')->has('exercise.goal_card.predictions', 2)
        ->where('exercise.goal_card.predictions.0.label', '3 months')->where('exercise.goal_card.predictions.1.label', '6 months')
        ->has('exercise.goal_card.predictions.0.ladder', 4)->where('exercise.goal_card.goal', null)->has('exercise.goal_card.suggest.kg'));
});

it('gives no prediction without enough sessions, and says so', function () {
    $u = loggedInUser();
    goalSeed($u, '2026-11-10', [[80, 8]]);
    goalSeed($u, '2026-11-17', [[82.5, 8]]);
    $this->actingAs($u)->get('/lifting/exercise/BP1')->assertInertia(fn ($p) => $p->where('exercise.goal_card.trend.status', 'not_enough_data')->where('exercise.goal_card.predictions', [])->where('exercise.goal_card.suggest', null));
});

it('saves a goal, shows progress, and replaces it when you set another', function () {
    $u = loggedInUser();
    risingBench($u);
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 100, 'target_reps' => 8, 'target_date' => '2027-03-01'])->assertSessionHasNoErrors();
    $this->actingAs($u)->get('/lifting/exercise/BP1')->assertInertia(fn ($p) => $p->where('exercise.goal_card.goal.kg', 100)->where('exercise.goal_card.goal.status', 'in_progress')->has('exercise.goal_card.goal.progress_pct'));
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 95, 'target_reps' => 8])->assertSessionHasNoErrors();
    expect(DB::table('lift_goals')->where('user_id', $u->id)->count())->toBe(1)->and((float) DB::table('lift_goals')->value('target_kg'))->toBe(95.0);
});

it('refuses a goal you have already lifted, and bad numbers', function () {
    $u = loggedInUser();
    risingBench($u);
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 85, 'target_reps' => 8])->assertSessionHasErrors('target_kg');
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 100, 'target_reps' => 15])->assertSessionHasErrors('target_reps');
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 100, 'target_reps' => 8, 'target_date' => '2026-11-01'])->assertSessionHasErrors('target_date');
    $this->actingAs($u)->put('/lifting/exercise/NOPE/goal', ['target_kg' => 100, 'target_reps' => 8])->assertNotFound();
    expect(DB::table('lift_goals')->count())->toBe(0);
});

it('marks a goal reached only from a real set, and moves it to the shelf and the Today card', function () {
    $u = loggedInUser();
    risingBench($u);
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 90, 'target_reps' => 8]);
    $this->actingAs($u)->get('/lifting/goals')->assertInertia(fn ($p) => $p->component('LiftGoals')->has('board.active', 1)->has('board.reached', 0));
    goalSeed($u, '2026-11-24', [[90, 8]]);   // today
    $this->actingAs($u)->get('/lifting/goals')->assertInertia(fn ($p) => $p->has('board.active', 0)->has('board.reached', 1)->where('board.reached.0.goal.reached_on', '2026-11-24')->where('board.reached.0.goal.progress_pct', 100));
    $this->actingAs($u)->get('/')->assertInertia(fn ($p) => $p->where('achievements.0.kind', 'goal')->where('achievements.0.title', 'Goal reached: Bench Press'));
});

it('deletes a goal', function () {
    $u = loggedInUser();
    risingBench($u);
    $this->actingAs($u)->put('/lifting/exercise/BP1/goal', ['target_kg' => 100, 'target_reps' => 8]);
    $this->actingAs($u)->delete('/lifting/exercise/BP1/goal')->assertRedirect();
    expect(DB::table('lift_goals')->count())->toBe(0);
});

it('keeps goals private to their owner', function () {
    $a = loggedInUser();
    risingBench($a);
    $this->actingAs($a)->put('/lifting/exercise/BP1/goal', ['target_kg' => 100, 'target_reps' => 8]);
    $b = loggedInUser();
    $this->actingAs($b)->get('/lifting/goals')->assertInertia(fn ($p) => $p->has('board.active', 0));
});
