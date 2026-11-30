<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Your own photos, shown as backgrounds in the recap of the month their date falls in. Files live on the private disk, never public.
        Schema::create('recap_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('local_date');
            $table->string('path');
            $table->string('mime', 20);
            $table->unsignedInteger('bytes');
            $table->unsignedSmallInteger('width');
            $table->unsignedSmallInteger('height');
            $table->timestamps();
            $table->index(['user_id', 'local_date']);
        });

        // Music you upload for the reel. `credit` is shown on screen (needed for licences such as CC BY).
        Schema::create('recap_tracks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 80);
            $table->string('artist', 80)->nullable();
            $table->string('credit', 300)->nullable();
            $table->string('path');
            $table->string('mime', 40);
            $table->unsignedInteger('bytes');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recap_tracks');
        Schema::dropIfExists('recap_photos');
    }
};
