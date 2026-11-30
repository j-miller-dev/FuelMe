<?php

use App\Services\MonthlyRecapService;
use Illuminate\Support\Facades\DB;

function recapSeed($user, string $date): void
{
    DB::table('water_logs')->insert(['user_id' => $user->id, 'local_date' => $date, 'ml' => 3000, 'idempotency_key' => (string) \Illuminate\Support\Str::uuid(), 'created_at' => now(), 'updated_at' => now()]);
}

it('lists the month that just finished and offers the current one as a preview', function () {
    $user = loggedInUser();
    $this->actingAs($user)->get('/recap')->assertOk()->assertInertia(fn ($p) => $p->component('Recaps')->has('current.month')->has('months', 1));
});

it('makes and stores a finished month the first time you open it, and keeps it after', function () {
    $user = loggedInUser();
    $svc = app(MonthlyRecapService::class);
    $prev = MonthlyRecapService::prevMonth($svc->currentMonth($user));
    for ($i = 1; $i <= 8; $i++) {
        recapSeed($user, sprintf('%s-%02d', $prev, $i));
    }
    $this->actingAs($user)->get("/recap/{$prev}")->assertOk()->assertInertia(fn ($p) => $p->component('Recap')->where('recap.empty', false)->where('recap.partial', false));
    expect(DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', $prev)->count())->toBe(1);
    // Data logged afterwards does not change a stored month until you rebuild it.
    recapSeed($user, sprintf('%s-20', $prev));
    $before = DB::table('monthly_recaps')->where('user_id', $user->id)->value('payload');
    $this->actingAs($user)->get("/recap/{$prev}")->assertOk();
    expect(DB::table('monthly_recaps')->where('user_id', $user->id)->value('payload'))->toBe($before);
    $this->actingAs($user)->post("/recap/{$prev}/rebuild")->assertRedirect("/recap/{$prev}");
    expect(DB::table('monthly_recaps')->where('user_id', $user->id)->value('payload'))->not->toBe($before);
});

it('shows the current month as a live preview that is not stored', function () {
    $user = loggedInUser();
    $cur = app(MonthlyRecapService::class)->currentMonth($user);
    $today = now($user->profile->tz)->toDateString();
    for ($i = 0; $i < 6; $i++) {
        recapSeed($user, date('Y-m-d', strtotime("{$today} -{$i} days")));
    }
    $this->actingAs($user)->get("/recap/{$cur}")->assertOk()->assertInertia(fn ($p) => $p->where('recap.partial', true));
    expect(DB::table('monthly_recaps')->where('user_id', $user->id)->count())->toBe(0);
});

it('rejects bad and future months', function () {
    $user = loggedInUser();
    $this->actingAs($user)->get('/recap/2026-13')->assertNotFound();
    $this->actingAs($user)->get('/recap/nonsense')->assertNotFound();
    $this->actingAs($user)->get('/recap/2999-01')->assertNotFound();
    $this->actingAs($user)->post('/recap/' . app(MonthlyRecapService::class)->currentMonth($user) . '/rebuild')->assertNotFound();
});

it('makes last month on the 1st from 08:00 local, once, and notifies only once', function () {
    $user = loggedInUser();
    $tz = $user->profile->tz;
    \Illuminate\Support\Carbon::setTestNow(\Illuminate\Support\Carbon::parse('2026-12-01 09:00', $tz));
    for ($i = 1; $i <= 8; $i++) {
        recapSeed($user, sprintf('2026-11-%02d', $i));
    }
    $this->artisan('recap:monthly')->assertExitCode(0);
    $row = DB::table('monthly_recaps')->where('user_id', $user->id)->where('month', '2026-11')->first();
    expect($row)->not->toBeNull()->and($row->notified_at)->not->toBeNull();
    $stamp = $row->notified_at;
    $this->artisan('recap:monthly')->assertExitCode(0);
    expect(DB::table('monthly_recaps')->where('user_id', $user->id)->value('notified_at'))->toBe($stamp);
    \Illuminate\Support\Carbon::setTestNow();
});

it('does nothing before 08:00 or on other days of the month', function () {
    $user = loggedInUser();
    $tz = $user->profile->tz;
    foreach (['2026-12-01 06:00', '2026-12-02 09:00'] as $t) {
        \Illuminate\Support\Carbon::setTestNow(\Illuminate\Support\Carbon::parse($t, $tz));
        $this->artisan('recap:monthly')->assertExitCode(0);
    }
    expect(DB::table('monthly_recaps')->count())->toBe(0);
    \Illuminate\Support\Carbon::setTestNow();
});
