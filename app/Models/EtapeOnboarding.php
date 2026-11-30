<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EtapeOnboarding extends Model
{
    protected $table = 'etape_onboarding';
    public $timestamps = false;

    protected $fillable = [
        'libelle',
        'moyenne_debloquee',
        'ordre'
    ];

    public function questions(): HasMany
    {
        return $this->hasMany(QuestionQuizz::class, 'id_etape_onboarding');
    }

    public function documentsOnboarding(): HasMany
    {
        return $this->hasMany(DocumentOnboarding::class, 'id_etape');
    }
}
