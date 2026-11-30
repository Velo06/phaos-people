<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('etape_onboarding', function (Blueprint $table) {
            $table->id();
            $table->string('libelle', 150)->unique();
            $table->decimal('moyenne_debloquee', 3, 1);
            $table->integer('ordre')->default(1);
        });

        DB::statement('ALTER TABLE etape_onboarding ADD CONSTRAINT chk_moyenne CHECK (moyenne_debloquee >= 5)');

    }

    public function down(): void
    {
        Schema::dropIfExists('etape_onboarding');
    }
};
