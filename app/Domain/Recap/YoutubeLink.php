<?php
declare(strict_types=1);

namespace App\Domain\Recap;

/** Pulls the 11-character video id out of a YouTube link (watch, youtu.be, shorts, embed, live, music.youtube.com). Pure. */
final class YoutubeLink
{
    private const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be', 'www.youtu.be'];

    public static function id(string $input): ?string
    {
        $input = trim($input);
        if ($input === '') {
            return null;
        }
        if (self::valid($input)) {
            return $input;                       // a bare id
        }
        if (! preg_match('#^https?://#i', $input)) {
            $input = 'https://' . $input;
        }
        $u = parse_url($input);
        $host = strtolower((string) ($u['host'] ?? ''));
        if (! in_array($host, self::HOSTS, true)) {
            return null;
        }
        $path = (string) ($u['path'] ?? '');
        if (str_ends_with($host, 'youtu.be')) {
            $id = explode('/', ltrim($path, '/'))[0] ?? '';

            return self::valid($id) ? $id : null;
        }
        parse_str((string) ($u['query'] ?? ''), $q);
        if ($path === '/watch' && isset($q['v']) && is_string($q['v'])) {
            return self::valid($q['v']) ? $q['v'] : null;
        }
        if (preg_match('#^/(embed|shorts|live|v)/([^/?]+)#', $path, $m)) {
            return self::valid($m[2]) ? $m[2] : null;
        }

        return null;
    }

    public static function valid(string $id): bool
    {
        return preg_match('/^[A-Za-z0-9_-]{11}$/', $id) === 1;
    }
}
