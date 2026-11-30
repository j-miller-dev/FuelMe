<?php

namespace App\Http\Controllers;

use App\Domain\Foods\LocalDay;
use App\Services\ConsistencyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConsistencyController extends Controller
{
    public function show(Request $request, ConsistencyService $svc): Response|RedirectResponse
    {
        $user = $request->user();
        if (! $user->profile) {
            return redirect()->route('onboarding');
        }
        $today = LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);

        return Inertia::render('Consistency', ['grid' => $svc->overview($user, $today, 52)]);
    }

    /** One-tap daily checks: daylight and vitamin D. Nothing here is a dose or a medical claim. */
    public function habit(Request $request, ConsistencyService $svc, string $habit, string $date): JsonResponse
    {
        abort_unless(in_array($habit, ConsistencyService::HABITS, true), 404);
        $user = $request->user();
        $today = LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);
        abort_unless(preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) === 1 && $date <= $today && $date > date('Y-m-d', strtotime($today . ' -30 days')), 422);
        $d = $request->validate(['on' => ['required', 'boolean']]);
        $svc->setHabit($user, $habit, $date, (bool) $d['on']);

        return response()->json($svc->habitsFor($user, $date));
    }
}
