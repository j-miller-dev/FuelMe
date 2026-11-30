<?php

use App\Domain\Recap\YoutubeLink;

it('finds the id in the usual link shapes', function (string $in) {
    expect(YoutubeLink::id($in))->toBe('dQw4w9WgXcQ');
})->with([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PL123',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc',
    'https://youtu.be/dQw4w9WgXcQ?si=xyz',
    'youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
    'dQw4w9WgXcQ',
]);

it('refuses anything that is not a YouTube video link', function (string $in) {
    expect(YoutubeLink::id($in))->toBeNull();
})->with(['', 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/@channel', 'https://www.youtube.com/playlist?list=PL123', 'not a link']);
