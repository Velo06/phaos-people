<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents_variables', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('id_document');
            $table->string('cle', 120);
            $table->string('libelle', 180)->nullable();
            $table->string('type', 30)->default('text'); // text, date, number, textarea
            $table->string('etape', 50)->default('approbation_collaborateur'); // generation_rh, approbation_collaborateur, signature_direction
            $table->string('source', 30)->default('collaborateur'); // system, rh, collaborateur, direction
            $table->text('valeur')->nullable();
            $table->unsignedBigInteger('rempli_par')->nullable();
            $table->timestamp('rempli_le')->nullable();
            $table->timestamps();

            $table->foreign('id_document')
                ->references('id')
                ->on('document_collaborateur')
                ->onDelete('cascade');

            $table->foreign('rempli_par')
                ->references('id')
                ->on('personnel')
                ->nullOnDelete();

            $table->unique(['id_document', 'cle']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents_variables');
    }
};