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

    public const CODES_ROLE_CHEF = ['COLLAB', 'MANAGER', 'SUPERIEUR', 'RH', 'DG'];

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

    // Dans App\Models\CircuitValidation.php
    public static function prochaineEtapePourDemandeur(string $circuit, ?int $roleIdDemandeur, ?int $apresOrdre = 0): ?self
    {
        $etapes = self::where('circuit', $circuit)
            ->where('est_actif', true)
            ->where('ordre', '>', $apresOrdre)
            ->orderBy('ordre')
            ->get();

        foreach ($etapes as $etape) {
            // On saute automatiquement l'étape si le demandeur porte déjà ce rôle
            if ($roleIdDemandeur && (int) $etape->id_role_responsable === (int) $roleIdDemandeur) {
                continue;
            }

            return $etape;
        }

        return null; // Plus aucune étape -> validation finale
    }

    // Codes de rôle désignant l'étape "Chef hiérarchique" (adaptez selon votre table `roles`)

    public static function estEtapeChefHierarchique(self $etape): bool
    {
        $codeRole = strtoupper(trim((string) ($etape->roleResponsable?->code ?? '')));
        return in_array($codeRole, self::CODES_ROLE_CHEF, true);
    }

    /**
     * Retourne la prochaine étape active applicable pour un demandeur donné,
     * ou null si toutes les étapes restantes sont sautées (validation finale / auto-validation).
     */
    public static function prochaineEtapeApplicable(
        string $circuit,
        ?Personnel $demandeur,
        int $apresOrdre = 0
    ): ?self {
        $demandeur?->loadMissing('utilisateur.role');

        $roleIdDemandeur = $demandeur?->utilisateur?->id_role
            ?? $demandeur?->utilisateur?->role?->id;

        $idSuperieur = $demandeur?->id_superieur;
        $aUnSuperieur = !empty($idSuperieur) && (int) $idSuperieur !== (int) $demandeur?->id;

        $etapes = self::with('roleResponsable')
            ->where('circuit', $circuit)
            ->where('est_actif', true)
            ->where('ordre', '>', $apresOrdre)
            ->orderBy('ordre')
            ->get();

        foreach ($etapes as $etape) {
            if (self::estEtapeChefHierarchique($etape)) {
                // Étape hiérarchique : applicable uniquement si le demandeur a un supérieur N+1
                if (!$aUnSuperieur) {
                    continue;
                }

                return $etape;
            }

            // Étape non hiérarchique (ex. RH, Direction) : sauter si le demandeur a déjà ce rôle
            if ($roleIdDemandeur !== null && (int) $etape->id_role_responsable === (int) $roleIdDemandeur) {
                continue;
            }

            return $etape;
        }

        return null;
    }
}
