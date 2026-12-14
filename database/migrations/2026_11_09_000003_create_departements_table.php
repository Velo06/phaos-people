<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('departement', function (Blueprint $table) {
            $table->id();
            $table->string('libelle', 100)->unique();
            $table->string('department_code', 100)->unique();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('departement');
    }
};
