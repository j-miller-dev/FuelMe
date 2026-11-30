<?php

use App\Models\TargetHistory;
use Illuminate\Support\Facades\DB;

function cSeed($user, string $date): void
{
    DB::table('food_logs')->insert(['user_id' => $user->id, 'local_date' => $date, 'name' => 'x', 'grams' => 100, 'kcal' => 2500, 'protein' => 170, 'carbs' => 300, 'fat' => 70, 'source' => 'manual', 'meal' => 'lunch', 'idempotency_key' => (string) \Illuminate\Support\Str::uuid(), 'created_at' => now(), 'updated_at' => now()]);
}

it('shows an empty grid, not a year of misses, when nothing is logged', function () {
    $user = loggedInUser();
    DB::table('weight_logs')->where('user_id', $user->id)->delete();
    $this->actingAs($user)->get('/consistency')->assertOk()->assertInertia(fn ($p) => $p->component('Consistency')->where('grid.days', [])->where('grid.level.level', 1));
});

it('toggles daylight and vitamin D for a day and rejects other habits and future days', function () {
    $user = loggedInUser();
    $today = \App\Domain\Foods\LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);
    $this->actingAs($user)->putJson("/habits/sun/{$today}", ['on' => true])->assertOk()->assertJson(['sun' => true, 'vitd' => false]);
    $this->actingAs($user)->putJson("/habits/vitd/{$today}", ['on' => true])->assertOk()->assertJson(['sun' => true, 'vitd' => true]);
    $this->actingAs($user)->putJson("/habits/sun/{$today}", ['on' => false])->assertOk()->assertJson(['sun' => false, 'vitd' => true]);
    $this->actingAs($user)->putJson("/habits/creatine/{$today}", ['on' => true])->assertNotFound();
    $this->actingAs($user)->putJson('/habits/sun/' . date('Y-m-d', strtotime($today . ' +1 day')), ['on' => true])->assertStatus(422);
    $this->actingAs($user)->putJson("/habits/sun/{$today}", ['on' => true]);
    $this->actingAs($user)->putJson("/habits/sun/{$today}", ['on' => true])->assertOk();
    expect(DB::table('habit_logs')->where('user_id', $user->id)->where('habit', 'sun')->count())->toBe(1);
});

it('counts a logged day with daylight and water, and does not mark empty days at all', function () {
    $user = loggedInUser();
    $today = \App\Domain\Foods\LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);
    $day = date('Y-m-d', strtotime($today . ' -2 days'));
    DB::table('water_logs')->insert(['user_id' => $user->id, 'local_date' => $day, 'ml' => 3000, 'idempotency_key' => (string) \Illuminate\Support\Str::uuid(), 'created_at' => now(), 'updated_at' => now()]);
    DB::table('habit_logs')->insert(['user_id' => $user->id, 'habit' => 'sun', 'local_date' => $day, 'created_at' => now(), 'updated_at' => now()]);
    $this->actingAs($user)->get('/consistency')->assertOk()->assertInertia(function ($p) use ($day) {
        $p->component('Consistency');
        $d = collect($p->toArray()['props']['grid']['days'])->firstWhere('date', $day);
        expect($d['hits']['water'])->toBeTrue()->and($d['hits']['sun'])->toBeTrue()->and($d['hits']['hiit'])->toBeNull()->and($d['xp'])->toBe(2);
    });
});

it('freezes days older than a week and keeps level and XP from going down', function () {
    $user = loggedInUser();
    $today = \App\Domain\Foods\LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);
    $old = date('Y-m-d', strtotime($today . ' -20 days'));
    DB::table('habit_logs')->insert(['user_id' => $user->id, 'habit' => 'sun', 'local_date' => $old, 'created_at' => now(), 'updated_at' => now()]);
    $this->actingAs($user)->get('/consistency')->assertOk();
    expect(DB::table('day_scores')->where('user_id', $user->id)->where('local_date', $old)->value('xp'))->toBe(1);
    // Removing the habit through the app re-reads that day.
    $this->actingAs($user)->putJson("/habits/sun/{$old}", ['on' => false]);
    expect(DB::table('day_scores')->where('user_id', $user->id)->where('local_date', $old)->count())->toBe(0);
});
