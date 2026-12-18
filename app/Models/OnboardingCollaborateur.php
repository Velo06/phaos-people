<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Model;

class OnboardingCollaborateur extends Model
{
    protected $table = 'onboarding_collaborateur';
    public $timestamps = false;
    protected $fillable = [
        'id_personnel',
        'id_etape_onboarding',
        'score',
        'valide',
        'date_heure',
    ];


    public function onboarding(): BelongsTo
    {
        return $this->belongsTo(Personnel::class, 'id_personnel');
    }

    public function etape(): BelongsTo
    {
        return $this->belongsTo(EtapeOnboarding::class, 'id_etape_onboarding');
    }
}
