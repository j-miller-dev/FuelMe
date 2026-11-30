<?php

namespace App\Http\Controllers;

use App\Domain\Foods\LocalDay;
use App\Services\RecapMediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class RecapMediaController extends Controller
{
    public function index(Request $request, RecapMediaService $media): Response
    {
        $user = $request->user();
        abort_unless($user->profile, 404);

        return Inertia::render('RecapMedia', ['photos' => array_reverse($media->photos($user)), 'tracks' => $media->tracks($user),
            'today' => LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour), 'limits' => ['photos' => RecapMediaService::MAX_PHOTOS, 'tracks' => RecapMediaService::MAX_TRACKS]]);
    }

    public function storePhoto(Request $request, RecapMediaService $media): JsonResponse
    {
        $user = $request->user();
        $today = LocalDay::of(now(), $user->profile->tz, $user->profile->rollover_hour);
        $d = $request->validate([
            'photo' => ['required', 'file', 'max:4096'],
            'local_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:' . $today, 'after:' . date('Y-m-d', strtotime($today . ' -800 days'))],
        ]);
        $r = $media->addPhoto($user, $request->file('photo'), $d['local_date']);

        return response()->json($r['ok'] ? ['photos' => array_reverse($media->photos($user))] : ['message' => $r['message']], $r['ok'] ? 201 : 422);
    }

    public function storeTrack(Request $request, RecapMediaService $media): JsonResponse
    {
        $user = $request->user();
        $d = $request->validate(['track' => ['required', 'file', 'max:20480'], 'title' => ['required', 'string', 'max:80'], 'artist' => ['nullable', 'string', 'max:80'], 'credit' => ['nullable', 'string', 'max:300']]);
        $r = $media->addTrack($user, $request->file('track'), trim($d['title']), $d['artist'] ?? null, $d['credit'] ?? null);

        return response()->json($r['ok'] ? ['tracks' => $media->tracks($user)] : ['message' => $r['message']], $r['ok'] ? 201 : 422);
    }

    public function storeYoutube(Request $request, RecapMediaService $media): JsonResponse
    {
        $user = $request->user();
        $d = $request->validate(['url' => ['required', 'string', 'max:300'], 'title' => ['nullable', 'string', 'max:80'], 'credit' => ['nullable', 'string', 'max:300']]);
        $r = $media->addYoutube($user, $d['url'], $d['title'] ?? null, $d['credit'] ?? null);

        return response()->json($r['ok'] ? ['tracks' => $media->tracks($user)] : ['message' => $r['message']], $r['ok'] ? 201 : 422);
    }

    public function destroyPhoto(Request $request, RecapMediaService $media, int $id): JsonResponse
    {
        abort_unless($media->delete($request->user(), 'recap_photos', $id), 404);

        return response()->json(['photos' => array_reverse($media->photos($request->user()))]);
    }

    public function destroyTrack(Request $request, RecapMediaService $media, int $id): JsonResponse
    {
        abort_unless($media->delete($request->user(), 'recap_tracks', $id), 404);

        return response()->json(['tracks' => $media->tracks($request->user())]);
    }

    public function photo(Request $request, int $id): BinaryFileResponse
    {
        return $this->file($request, 'recap_photos', $id, 'private, max-age=86400');
    }

    /** Audio is served by BinaryFileResponse, which understands Range requests (needed for seeking and for iPhone playback). */
    public function track(Request $request, int $id): BinaryFileResponse
    {
        return $this->file($request, 'recap_tracks', $id, 'private, max-age=86400');
    }

    private function file(Request $request, string $table, int $id, string $cache): BinaryFileResponse
    {
        $row = DB::table($table)->where('user_id', $request->user()->id)->where('id', $id)->first();
        abort_unless($row && $row->path && Storage::disk('local')->exists($row->path), 404);

        return response()->file(Storage::disk('local')->path($row->path), ['Content-Type' => $row->mime, 'Cache-Control' => $cache, 'X-Content-Type-Options' => 'nosniff']);
    }
}
