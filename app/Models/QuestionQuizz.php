<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuestionQuizz extends Model
{
    protected $table = 'question_quizz';
    public $timestamps = false;

    public function reponses(): HasMany
    {
        return $this->hasMany(ReponseQuizz::class, 'id_question');
    }

    public function etape(): BelongsTo
    {
        return $this->belongsTo(EtapeOnboarding::class, 'id_etape_onboarding');
    }
}
