<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A track is now either an uploaded file or a YouTube video played through YouTube's own embedded player (no file is stored for those).
        Schema::table('recap_tracks', function (Blueprint $table) {
            $table->string('youtube_id', 11)->nullable()->after('credit');
            $table->string('path')->nullable()->change();
            $table->string('mime', 40)->nullable()->change();
            $table->unsignedInteger('bytes')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('recap_tracks', fn (Blueprint $t) => $t->dropColumn('youtube_id'));
    }
};
