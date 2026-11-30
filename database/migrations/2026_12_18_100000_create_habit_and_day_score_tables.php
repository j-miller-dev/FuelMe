<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One-tap daily checks that nothing else records (daylight, vitamin D). Presence of a row = done that day.
        Schema::create('habit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('habit', 16);
            $table->date('local_date');
            $table->timestamps();
            $table->unique(['user_id', 'habit', 'local_date']);
        });

        // The raw numbers of a COMPLETED day, frozen once scored, so the year grid is fast and a day's credit does not move when a target changes later.
        // The last 7 days are always re-read (late logging). XP is derived from the raw numbers when scored.
        Schema::create('day_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('local_date');
            $table->json('raw');
            $table->unsignedTinyInteger('xp')->default(0);
            $table->timestamps();
            $table->unique(['user_id', 'local_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('day_scores');
        Schema::dropIfExists('habit_logs');
    }
};
