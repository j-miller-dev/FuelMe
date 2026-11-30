<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

function tinyJpeg(string $extra = ''): string
{
    return base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=') . $extra;
}
function jpegUpload(string $bytes = null, string $name = 'p.jpg'): UploadedFile
{
    $f = tempnam(sys_get_temp_dir(), 'jp');
    file_put_contents($f, $bytes ?? tinyJpeg());

    return new UploadedFile($f, $name, 'image/jpeg', null, true);
}
function aDay(int $back = 3): string
{
    $u = auth()->user();

    return date('Y-m-d', strtotime(\App\Domain\Foods\LocalDay::of(now(), $u->profile->tz, $u->profile->rollover_hour) . " -{$back} days"));
}

it('stores a photo privately, lists it, and serves it only to its owner', function () {
    Storage::fake('local');
    $a = loggedInUser();
    $b = loggedInUser();
    $this->actingAs($a);
    $d = aDay();
    $r = $this->post('/recap/photos', ['photo' => jpegUpload(), 'local_date' => $d], ['Accept' => 'application/json'])->assertCreated();
    $id = $r->json('photos.0.id');
    expect($r->json('photos.0.date'))->toBe($d);
    $this->get("/recap/photos/{$id}")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->actingAs($b)->get("/recap/photos/{$id}")->assertNotFound();
    $this->actingAs($b)->delete("/recap/photos/{$id}")->assertNotFound();
    $path = DB::table('recap_photos')->where('id', $id)->value('path');
    Storage::disk('local')->assertExists($path);
    $this->actingAs($a)->delete("/recap/photos/{$id}")->assertOk();
    Storage::disk('local')->assertMissing($path);
});

it('refuses a photo that still has camera metadata, a non-image, or a bad date', function () {
    Storage::fake('local');
    $this->actingAs($u = loggedInUser());
    $h = ['Accept' => 'application/json'];
    $this->post('/recap/photos', ['photo' => jpegUpload(tinyJpeg("Exif\0\0GPS")), 'local_date' => aDay()], $h)->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'metadata'));
    $this->post('/recap/photos', ['photo' => jpegUpload('not an image at all'), 'local_date' => aDay()], $h)->assertStatus(422);
    $this->post('/recap/photos', ['photo' => jpegUpload(), 'local_date' => date('Y-m-d', strtotime('+3 days'))], $h)->assertStatus(422);
    expect(DB::table('recap_photos')->count())->toBe(0);
});

it('stores a track with its credit, streams it with Range support, and deletes the file', function () {
    Storage::fake('local');
    $this->actingAs($u = loggedInUser());
    $tmp = tempnam(sys_get_temp_dir(), 'mp');
    file_put_contents($tmp, "ID3\x03\x00\x00\x00\x00\x00\x00" . str_repeat("\xff\xfb\x90\x00", 2500));
    $f = new UploadedFile($tmp, 'song.mp3', 'audio/mpeg', null, true);
    $r = $this->post('/recap/tracks', ['track' => $f, 'title' => 'Night Run', 'artist' => 'Someone', 'credit' => 'Music: Night Run by Someone, CC BY 4.0'], ['Accept' => 'application/json'])->assertCreated();
    expect($r->json('tracks.0.credit'))->toContain('CC BY 4.0');
    $id = $r->json('tracks.0.id');
    $this->get("/recap/tracks/{$id}")->assertOk()->assertHeader('Content-Type', 'audio/mpeg');
    $this->get("/recap/tracks/{$id}", ['Range' => 'bytes=0-99'])->assertStatus(206);
    $path = DB::table('recap_tracks')->where('id', $id)->value('path');
    $this->delete("/recap/tracks/{$id}")->assertOk();
    Storage::disk('local')->assertMissing($path);
});

it('refuses a track that is not audio', function () {
    Storage::fake('local');
    $this->actingAs(loggedInUser());
    $h = ['Accept' => 'application/json'];
    $this->post('/recap/tracks', ['track' => UploadedFile::fake()->create('x.exe', 10, 'application/octet-stream'), 'title' => 'x'], $h)->assertStatus(422);
    $this->post('/recap/tracks', ['track' => UploadedFile::fake()->create('x.mp3', 10, 'text/html'), 'title' => 'x'], $h)->assertStatus(422);
    $this->post('/recap/tracks', ['track' => UploadedFile::fake()->create('x.mp3', 10, 'audio/mpeg')], $h)->assertStatus(422);   // title is required
    expect(DB::table('recap_tracks')->count())->toBe(0);
});

it('hands the recap only the photos from that month, plus your tracks', function () {
    Storage::fake('local');
    $this->actingAs($u = loggedInUser());
    $cur = app(\App\Services\MonthlyRecapService::class)->currentMonth($u);
    $prev = \App\Services\MonthlyRecapService::prevMonth($cur);
    $h = ['Accept' => 'application/json'];
    $this->post('/recap/photos', ['photo' => jpegUpload(), 'local_date' => $prev . '-10'], $h);
    $this->post('/recap/photos', ['photo' => jpegUpload(), 'local_date' => $prev . '-11'], $h);
    DB::table('recap_photos')->where('local_date', $prev . '-11')->update(['local_date' => date('Y-m-d', strtotime($prev . '-01 -40 days'))]);
    $this->get("/recap/{$prev}")->assertOk()->assertInertia(fn ($p) => $p->has('photos', 1)->where('photos.0.date', $prev . '-10')->has('tracks', 0));
});

it('adds a YouTube link as a track, filling the title from YouTube, without storing a file', function () {
    Storage::fake('local');
    \Illuminate\Support\Facades\Http::fake(['www.youtube.com/oembed*' => \Illuminate\Support\Facades\Http::response(['title' => 'Cool Techno Mix', 'author_name' => 'Some Channel'], 200)]);
    $this->actingAs($u = loggedInUser());
    $r = $this->postJson('/recap/tracks/youtube', ['url' => 'https://youtu.be/dQw4w9WgXcQ?si=abc'])->assertCreated();
    expect($r->json('tracks.0'))->toMatchArray(['title' => 'Cool Techno Mix', 'artist' => 'Some Channel', 'yt' => 'dQw4w9WgXcQ', 'url' => null]);
    expect(Storage::disk('local')->allFiles())->toBe([]);
    $this->postJson('/recap/tracks/youtube', ['url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'])->assertStatus(422);   // same video twice
    $id = $r->json('tracks.0.id');
    $this->get("/recap/tracks/{$id}")->assertNotFound();    // nothing to stream
    $this->deleteJson("/recap/tracks/{$id}")->assertOk();
});

it('says why a YouTube link cannot be used', function () {
    $this->actingAs(loggedInUser());
    $this->postJson('/recap/tracks/youtube', ['url' => 'https://example.com/x'])->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'YouTube'));
    \Illuminate\Support\Facades\Http::fake(['www.youtube.com/oembed*' => \Illuminate\Support\Facades\Http::sequence()->push('', 401)->push('', 404)]);
    $this->postJson('/recap/tracks/youtube', ['url' => 'dQw4w9WgXcQ'])->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'does not allow'));
    $this->postJson('/recap/tracks/youtube', ['url' => 'dQw4w9WgXcQ'])->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'could not find'));
    expect(DB::table('recap_tracks')->count())->toBe(0);
});

it('still lets you add a link when YouTube cannot be reached, if you type a title', function () {
    \Illuminate\Support\Facades\Http::fake(fn () => throw new \Illuminate\Http\Client\ConnectionException('offline'));
    $this->actingAs(loggedInUser());
    $this->postJson('/recap/tracks/youtube', ['url' => 'dQw4w9WgXcQ'])->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'title'));
    $this->postJson('/recap/tracks/youtube', ['url' => 'dQw4w9WgXcQ', 'title' => 'My pick'])->assertCreated();
});
