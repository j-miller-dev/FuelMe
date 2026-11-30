<?php

namespace App\Services;

use App\Domain\Recap\YoutubeLink;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** Your recap photos and music. Files go on the private disk and are only ever served to you, through authenticated routes. */
class RecapMediaService
{
    public const MAX_PHOTOS = 80;

    public const MAX_TRACKS = 20;

    public const AUDIO_EXT = ['mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'ogg' => 'audio/ogg', 'wav' => 'audio/wav'];

    /** A browser-resized JPEG/WebP has no EXIF block. Refuse one that still has it, so a location can never be stored by accident. */
    public static function hasExif(string $bytes): bool
    {
        return str_contains(substr($bytes, 0, 65536), "Exif\0\0");
    }

    /** @return array{ok:bool,message?:string} */
    public function addPhoto(User $user, UploadedFile $file, string $date): array
    {
        if (DB::table('recap_photos')->where('user_id', $user->id)->count() >= self::MAX_PHOTOS) {
            return ['ok' => false, 'message' => 'You have ' . self::MAX_PHOTOS . ' photos already. Delete some first.'];
        }
        $bytes = (string) file_get_contents($file->getRealPath());
        $info = @getimagesizefromstring($bytes);
        if (! $info || ! in_array($info['mime'], ['image/jpeg', 'image/webp'], true)) {
            return ['ok' => false, 'message' => 'That is not a JPEG or WebP image.'];
        }
        if (self::hasExif($bytes)) {
            return ['ok' => false, 'message' => 'That photo still carries camera metadata (it can include a location). Upload it from the app, which removes it.'];
        }
        $ext = $info['mime'] === 'image/webp' ? 'webp' : 'jpg';
        $path = "recap/photos/{$user->id}/" . Str::uuid() . ".{$ext}";
        Storage::disk('local')->put($path, $bytes);
        DB::table('recap_photos')->insert(['user_id' => $user->id, 'local_date' => $date, 'path' => $path, 'mime' => $info['mime'], 'bytes' => strlen($bytes), 'width' => $info[0], 'height' => $info[1], 'created_at' => now(), 'updated_at' => now()]);

        return ['ok' => true];
    }

    /** @return array{ok:bool,message?:string} */
    public function addTrack(User $user, UploadedFile $file, string $title, ?string $artist, ?string $credit): array
    {
        if (DB::table('recap_tracks')->where('user_id', $user->id)->count() >= self::MAX_TRACKS) {
            return ['ok' => false, 'message' => 'You have ' . self::MAX_TRACKS . ' tracks already. Delete some first.'];
        }
        $ext = strtolower($file->getClientOriginalExtension());
        $mime = self::AUDIO_EXT[$ext] ?? null;
        $real = (string) $file->getMimeType();
        // The extension decides how it is served; the content must look like audio (or an mp4 container for .m4a).
        if (! $mime || ! (str_starts_with($real, 'audio/') || ($ext === 'm4a' && in_array($real, ['video/mp4', 'application/octet-stream'], true)) || ($ext === 'ogg' && $real === 'application/ogg'))) {
            return ['ok' => false, 'message' => 'Use an mp3, m4a, ogg or wav file.'];
        }
        $path = "recap/tracks/{$user->id}/" . Str::uuid() . ".{$ext}";
        Storage::disk('local')->putFileAs(dirname($path), $file, basename($path));
        DB::table('recap_tracks')->insert(['user_id' => $user->id, 'title' => $title, 'artist' => $artist, 'credit' => $credit, 'path' => $path, 'mime' => $mime, 'bytes' => $file->getSize(), 'created_at' => now(), 'updated_at' => now()]);

        return ['ok' => true];
    }

    /**
     * Add a YouTube video as a track. It is played by YouTube's embedded player, never downloaded. YouTube's oEmbed answers 401/403 for videos that
     * cannot be embedded and 404 for ones that do not exist; a network failure does not block adding (the title can be typed).
     *
     * @return array{ok:bool,message?:string}
     */
    public function addYoutube(User $user, string $url, ?string $title, ?string $credit): array
    {
        $id = YoutubeLink::id($url);
        if ($id === null) {
            return ['ok' => false, 'message' => 'That does not look like a YouTube video link.'];
        }
        if (DB::table('recap_tracks')->where('user_id', $user->id)->count() >= self::MAX_TRACKS) {
            return ['ok' => false, 'message' => 'You have ' . self::MAX_TRACKS . ' tracks already. Delete some first.'];
        }
        if (DB::table('recap_tracks')->where('user_id', $user->id)->where('youtube_id', $id)->exists()) {
            return ['ok' => false, 'message' => 'That video is already in your list.'];
        }
        $name = null;
        $author = null;
        try {
            $r = Http::timeout(6)->get('https://www.youtube.com/oembed', ['url' => "https://www.youtube.com/watch?v={$id}", 'format' => 'json']);
            if (in_array($r->status(), [401, 403], true)) {
                return ['ok' => false, 'message' => 'The owner of that video does not allow it to be played in other apps. Pick another one.'];
            }
            if ($r->status() === 404) {
                return ['ok' => false, 'message' => 'YouTube could not find that video (it may be private or deleted).'];
            }
            if ($r->successful()) {
                $name = (string) $r->json('title');
                $author = (string) $r->json('author_name');
            }
        } catch (\Throwable) {
            // offline or blocked: carry on with what was typed
        }
        $title = trim((string) ($title ?: $name));
        if ($title === '') {
            return ['ok' => false, 'message' => 'Could not read the title. Type one in.'];
        }
        DB::table('recap_tracks')->insert(['user_id' => $user->id, 'title' => mb_substr($title, 0, 80), 'artist' => $author ? mb_substr($author, 0, 80) : null, 'credit' => $credit, 'youtube_id' => $id, 'path' => null, 'mime' => null, 'bytes' => null, 'created_at' => now(), 'updated_at' => now()]);

        return ['ok' => true];
    }

    public function delete(User $user, string $table, int $id): bool
    {
        $row = DB::table($table)->where('user_id', $user->id)->where('id', $id)->first();
        if (! $row) {
            return false;
        }
        $row->path && Storage::disk('local')->delete($row->path);
        DB::table($table)->where('id', $id)->delete();

        return true;
    }

    /** @return list<array<string,mixed>> */
    public function photos(User $user, ?string $month = null): array
    {
        $q = DB::table('recap_photos')->where('user_id', $user->id)->orderBy('local_date')->orderBy('id');
        $month && $q->where('local_date', '>=', $month . '-01')->where('local_date', '<=', date('Y-m-t', strtotime($month . '-01')));

        return $q->get()->map(fn ($p) => ['id' => (int) $p->id, 'date' => substr((string) $p->local_date, 0, 10), 'url' => "/recap/photos/{$p->id}", 'w' => (int) $p->width, 'h' => (int) $p->height])->all();
    }

    /** @return list<array<string,mixed>> */
    public function tracks(User $user): array
    {
        return DB::table('recap_tracks')->where('user_id', $user->id)->orderBy('id')->get()->map(fn ($t) => ['id' => (int) $t->id, 'title' => $t->title, 'artist' => $t->artist, 'credit' => $t->credit, 'url' => $t->youtube_id ? null : "/recap/tracks/{$t->id}", 'yt' => $t->youtube_id, 'mb' => $t->bytes ? round($t->bytes / 1048576, 1) : null])->all();
    }
}
