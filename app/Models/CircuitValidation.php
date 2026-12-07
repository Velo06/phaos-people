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

    public const CODES_ROLE_CHEF = ['CHEF_HIERARCHIQUE', 'CHEF', 'MANAGER', 'SUPERIEUR'];

    public function roleResponsable()
    {
        return $this->belongsTo(Role::class, 'id_role_responsable');
    }

    public static function estEtapeChefHierarchique(self $etape): bool
    {
        $codeRole = strtoupper(trim((string) ($etape->roleResponsable?->code ?? '')));
        return in_array($codeRole, self::CODES_ROLE_CHEF, true);
    }

    public static function prochaineEtapeApplicable(
        string $circuit,
        ?Personnel $demandeur,
        int $apresOrdre = 0
    ): ?self {
        $demandeur?->loadMissing('utilisateur.role');

        $roleIdDemandeur = $demandeur?->utilisateur?->id_role
            ?? $demandeur?->utilisateur?->role?->id;

        $idChef = $demandeur?->id_chef_hierarchique;
        $aUnChef = !empty($idChef) && (int) $idChef !== (int) $demandeur?->id;

        $etapes = self::with('roleResponsable')
            ->where('circuit', strtoupper(trim($circuit)))
            ->where('est_actif', true)
            ->where('ordre', '>', $apresOrdre)
            ->orderBy('ordre')
            ->get();

        foreach ($etapes as $etape) {
            if (self::estEtapeChefHierarchique($etape)) {
                if (!$aUnChef) {
                    continue;
                }
                return $etape;
            }

            if ($roleIdDemandeur !== null && (int) $etape->id_role_responsable === (int) $roleIdDemandeur) {
                continue;
            }

            return $etape;
        }

        return null;
    }
}
