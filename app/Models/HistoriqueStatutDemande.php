<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HIstoriqueStatutDemande extends Model
{
    protected $table = 'historique_statut_demande_absence';
    public $timestamps = false;
    protected $fillable = [
        'id_demande',
        'id_statut',
        'date_heure',
        'id_responsable',
        'etape_circuit_courant',
    ];
}
