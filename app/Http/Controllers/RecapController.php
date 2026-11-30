<?php

namespace App\Http\Controllers;

use App\Services\MonthlyRecapService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RecapController extends Controller
{
    public function index(Request $request, MonthlyRecapService $svc): Response|RedirectResponse
    {
        $user = $request->user();
        if (! $user->profile) {
            return redirect()->route('onboarding');
        }
        $cur = $svc->currentMonth($user);
        $prev = MonthlyRecapService::prevMonth($cur);
        $months = collect($svc->stored($user));
        // The month just finished is always offered (made on first open if the scheduler has not yet).
        $months->contains('month', $prev) || $months->prepend(['month' => $prev, 'label' => date('F Y', strtotime($prev . '-01')), 'empty' => false, 'volume' => null]);

        return Inertia::render('Recaps', ['current' => ['month' => $cur, 'label' => date('F Y', strtotime($cur . '-01'))], 'months' => $months->sortByDesc('month')->values()]);
    }

    public function show(Request $request, MonthlyRecapService $svc, \App\Services\RecapMediaService $media, string $month): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->profile && MonthlyRecapService::validMonth($month) && $month <= $svc->currentMonth($user), 404);

        // Photos and music are attached at read time, so adding one later shows up without rebuilding a frozen recap.
        return Inertia::render('Recap', ['recap' => $svc->get($user, $month), 'photos' => $media->photos($user, $month), 'tracks' => $media->tracks($user)]);
    }

    public function rebuild(Request $request, MonthlyRecapService $svc, string $month): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->profile && MonthlyRecapService::validMonth($month) && $month < $svc->currentMonth($user), 404);
        $svc->get($user, $month, true);

        return redirect()->route('recap.show', $month);
    }
}
