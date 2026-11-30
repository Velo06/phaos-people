<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReponseQuizz extends Model
{
    protected $table = 'reponse_quizz';
    public $timestamps = false;
    protected $fillable = [
        'id_question',
        'reponse',
        'note'
    ];

    public function question(): BelongsTo
    {
        return $this->belongsTo(QuestionQuizz::class, 'id_question');
    }
}
