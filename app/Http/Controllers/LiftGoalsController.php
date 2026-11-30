<?php

namespace App\Http\Controllers;

use App\Services\Hevy\GoalsService;
use App\Services\Hevy\LiftsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LiftGoalsController extends Controller
{
    public function index(Request $request, GoalsService $goals): Response|RedirectResponse
    {
        $user = $request->user();
        if (! $user->profile) {
            return redirect()->route('onboarding');
        }

        return Inertia::render('LiftGoals', ['board' => $goals->board($user)]);
    }

    public function save(Request $request, GoalsService $goals, LiftsService $lifts, string $id): RedirectResponse
    {
        $d = $request->validate([
            'target_kg' => ['required', 'numeric', 'min:1', 'max:500'],
            'target_reps' => ['required', 'integer', 'min:1', 'max:12'],
            'target_date' => ['nullable', 'date_format:Y-m-d', 'after:today', 'before:' . now()->addYears(3)->toDateString()],
        ]);
        $ex = $lifts->exercise($request->user(), $id);
        abort_if($ex === null, 404);
        $err = $goals->save($request->user(), $id, $ex['title'], (float) $d['target_kg'], (int) $d['target_reps'], $d['target_date'] ?? null);

        return $err ? back()->withErrors(['target_kg' => $err]) : back();
    }

    public function clear(Request $request, GoalsService $goals, string $id): RedirectResponse
    {
        $goals->clear($request->user(), $id);

        return back();
    }
}
