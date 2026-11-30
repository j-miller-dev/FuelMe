<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // YOUR target for a lift ("100 kg for 8"), one per Hevy exercise. Reached is worked out from your logged sets, never stored.
        Schema::create('lift_goals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('template_id', 64);
            $table->string('title', 160);
            $table->decimal('target_kg', 6, 2);
            $table->unsignedSmallInteger('target_reps');
            $table->date('target_date')->nullable();
            $table->decimal('baseline_e1rm', 6, 1)->nullable();   // your best estimated 1RM the day the goal was set: the start of the progress bar
            $table->date('start_date');
            $table->timestamps();
            $table->unique(['user_id', 'template_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lift_goals');
    }
};
