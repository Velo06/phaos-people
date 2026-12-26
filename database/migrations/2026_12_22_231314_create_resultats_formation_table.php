<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('resultats_formation', function (Blueprint $table) {
            $table->id();
            $table->string('employee_id', 50);
            $table->string('course_code', 100);
            $table->string('course_title');
            $table->string('status', 20);
            $table->decimal('progress_percent', 5, 2)->nullable();
            $table->decimal('grade', 8, 2)->nullable();
            $table->decimal('grade_max', 8, 2)->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->timestamps();
            $table->unique(['employee_id', 'course_code']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('resultats_formation');
    }
};
