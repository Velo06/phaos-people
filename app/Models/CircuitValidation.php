<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CircuitValidation extends Model
{
    protected $table = 'circuit_validation';
    public $timestamps = false;

    protected $fillable = [
        'circuit',
        'libelle',
        'id_role_responsable',
        'est_actif',
        'ordre',
    ];

    protected $casts = [
        'est_actif' => 'boolean',
        'ordre' => 'integer',
    ];

    public function roleResponsable()
    {
        return $this->belongsTo(Role::class, 'id_role_responsable');
    }

    public static function premiereEtape(string $circuit = 'ABSENCE'): ?self
    {
        return self::where('circuit', $circuit)
            ->where('est_actif', true)
            ->orderBy('ordre')
            ->orderBy('id')
            ->first();
    }

    public function etapeSuivante(): ?self
    {
        return self::where('circuit', $this->circuit)
            ->where('est_actif', true)
            ->where(function ($q) {
                $q->where('ordre', '>', $this->ordre)
                  ->orWhere(function ($sub) {
                      $sub->where('ordre', $this->ordre)
                          ->where('id', '>', $this->id);
                  });
            })
            ->orderBy('ordre')
            ->orderBy('id')
            ->first();
    }
}
