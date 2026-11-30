<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReponseQuizz extends Model
{
    protected $table = 'reponse_quizz';
    public $timestamps = false;

    public function question(): BelongsTo
    {
        return $this->belongsTo(QuestionQuizz::class, 'id_question');
    }
}
