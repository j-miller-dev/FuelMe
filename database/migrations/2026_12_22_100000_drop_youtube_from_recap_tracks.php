<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// YouTube-link tracks were removed: tracks are uploaded files only. Any link rows (they have no file) are deleted.
return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasColumn('recap_tracks', 'youtube_id')) {
            DB::table('recap_tracks')->whereNotNull('youtube_id')->delete();
            Schema::table('recap_tracks', fn (Blueprint $t) => $t->dropColumn('youtube_id'));
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('recap_tracks', 'youtube_id')) {
            Schema::table('recap_tracks', fn (Blueprint $t) => $t->string('youtube_id', 11)->nullable());
        }
    }
};
