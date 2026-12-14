<?php

namespace App\Http\Controllers;

use App\Models\CircuitValidation;
use App\Models\DemandeAbsence;
use App\Models\SoldeConge;
use App\Models\StatutAbsence;
use App\Models\Personnel;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class ValidationAbsenceController extends Controller
{
    private const STATUTS_CLOTURES = ['VALIDE', 'REFUSE'];

    private function roleIdUtilisateur($utilisateur): ?int
    {
        if (!$utilisateur) {
            return null;
        }

        $roleId = $utilisateur->id_role ?? $utilisateur->role?->id;
        return $roleId !== null ? (int) $roleId : null;
    }

    private function estSuperieurHierarchique($utilisateur): bool
    {
        if (empty($utilisateur?->id_personnel)) {
            return false;
        }

        return Personnel::where('id_chef_hierarchique', (int) $utilisateur->id_personnel)->exists();
    }

    private function etapesUtilisateur($utilisateur)
    {
        $roleId = $utilisateur->id_role ?? $utilisateur->role?->id;
        $estChef = $this->estSuperieurHierarchique($utilisateur);

        return CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->get()
            ->filter(function ($etape) use ($roleId, $estChef) {
                // 1. Correspondance directe par rôle
                if ($roleId !== null && (int) $etape->id_role_responsable === (int) $roleId) {
                    return true;
                }

                // 2. Étape Chef hiérarchique : accessible à tout utilisateur ayant au moins un subordonné direct
                if (CircuitValidation::estEtapeChefHierarchique($etape) && $estChef) {
                    return true;
                }

                return false;
            })
            ->values();
    }

    private function calculerNombreJours(DemandeAbsence $demande): float
    {
        if (!$demande->date_debut) {
            return 0;
        }

        $debut = Carbon::parse($demande->date_debut)->startOfDay();
        $fin = $demande->date_fin
            ? Carbon::parse($demande->date_fin)->startOfDay()
            : $debut->copy();

        if ($fin->lt($debut)) {
            return 0;
        }

        return (float) ($debut->diffInDays($fin) + 1);
    }

    public function index(Request $request)
    {
        $utilisateur = auth()->user();
        $etapesUser = $this->etapesUtilisateur($utilisateur);

        if ($etapesUser->isEmpty()) {
            abort(403, 'Vous n\'êtes responsable d\'aucune étape dans le circuit de validation des absences.');
        }

        $etapeIdsUser = $etapesUser->pluck('id')->map(fn ($id) => (int) $id)->all();
        $filtre = $request->input('filtre', 'a_traiter'); // 'a_traiter' | 'historique'

        // Récupération des critères de filtrage
        $dateMin = $request->input('date_min');
        $dateMax = $request->input('date_max');
        $departementId = $request->input('departement_id');
        $posteId = $request->input('poste_id');
        $recherche = trim((string) $request->input('recherche', ''));

        $query = DemandeAbsence::with([
            'personnel.departement',
            'personnel.posteActuel',
            'typeAbsence',
            'typePermission',
            'interim',
            'statut',
            'etapeCourante.roleResponsable',
        ])->orderByDesc('date_heure_demande');

        $etapesChefIds = $etapesUser
            ->filter(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $etapesGlobalesIds = $etapesUser
            ->reject(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if ($filtre === 'a_traiter') {
            $query->whereNotNull('etape_circuit_courant')
                // Exclure les propres demandes du validateur connecté
                ->where('id_personnel', '!=', $utilisateur->id_personnel)
                ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES))
                ->where(function ($q) use ($etapesChefIds, $etapesGlobalesIds, $utilisateur) {
                    if (!empty($etapesGlobalesIds)) {
                        $q->whereIn('etape_circuit_courant', $etapesGlobalesIds);
                    }
                    if (!empty($etapesChefIds)) {
                        $q->orWhere(function ($sub) use ($etapesChefIds, $utilisateur) {
                            $sub->whereIn('etape_circuit_courant', $etapesChefIds)
                                ->whereHas('personnel', fn ($p) => $p->where('id_chef_hierarchique', $utilisateur->id_personnel));
                        });
                    }
                });
        } else {
            $query->where(function ($q) use ($utilisateur, $etapesGlobalesIds) {
                // Demandes où l'utilisateur a enregistré une décision
                $q->whereHas('historiques', fn ($h) => $h->where('id_responsable', $utilisateur->id_personnel));

                if (!empty($etapesGlobalesIds)) {
                    // Validateur global (RH / Direction) : voit aussi toutes les demandes clôturées
                    $q->orWhereHas('statut', fn ($s) => $s->whereIn('code', self::STATUTS_CLOTURES));
                } else {
                    // Chef hiérarchique uniquement : voit les demandes clôturées de ses subordonnés
                    $q->orWhere(function ($sub) use ($utilisateur) {
                        $sub->whereHas('statut', fn ($s) => $s->whereIn('code', self::STATUTS_CLOTURES))
                            ->whereHas('personnel', fn ($p) => $p->where('id_chef_hierarchique', $utilisateur->id_personnel));
                    });
                }
            });
        }

        // Filtre par période (chevauchement avec [date_debut, date_fin] de la demande)
        if (!empty($dateMin)) {
            $query->whereDate('date_fin', '>=', $dateMin);
        }
        if (!empty($dateMax)) {
            $query->whereDate('date_debut', '<=', $dateMax);
        }

        // Filtre par département et poste du collaborateur
        if (!empty($departementId)) {
            $query->whereHas('personnel', fn ($p) => $p->where('id_departement', (int) $departementId));
        }
        if (!empty($posteId)) {
            $query->whereHas('personnel', fn ($p) => $p->where('id_poste_actuel', (int) $posteId));
        }

        // Recherche multicritère : nom, prénom, matricule, type d'absence, motif
        if ($recherche !== '') {
            $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $recherche) . '%';
            $query->where(function ($q) use ($like) {
                $q->whereHas('personnel', function ($p) use ($like) {
                    $p->where('nom', 'ilike', $like)
                        ->orWhere('prenom', 'ilike', $like)
                        ->orWhere('matricule', 'ilike', $like)
                        ->orWhereRaw("CONCAT_WS(' ', prenom, nom) ILIKE ?", [$like])
                        ->orWhereRaw("CONCAT_WS(' ', nom, prenom) ILIKE ?", [$like]);
                })
                ->orWhere('motif', 'ilike', $like)
                ->orWhereHas('typeAbsence', fn ($t) => $t->where('libelle', 'ilike', $like));
            });
        }

        $demandes = $query->get()->map(function ($d) use ($etapeIdsUser, $utilisateur) {
            return [
                'id' => $d->id,
                'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                'matricule' => $d->personnel?->matricule,
                'departement' => $d->personnel?->departement?->libelle,
                'poste' => $d->personnel?->posteActuel?->libelle,
                'type_absence' => $d->typeAbsence?->libelle,
                'type_code' => $d->typeAbsence?->code,
                'type_permission' => $d->typePermission?->libelle,
                'date_debut' => $d->date_debut,
                'date_fin' => $d->date_fin,
                'heure_debut' => $d->heure_debut,
                'heure_fin' => $d->heure_fin,
                'nombre_jours' => $this->calculerNombreJours($d),
                'hors_delai' => (bool) $d->hors_delai,
                'interim' => $d->interim ? trim($d->interim->prenom . ' ' . $d->interim->nom) : null,
                'passation' => $d->passation,
                'motif' => $d->motif,
                'piece_jointe' => $d->piece_jointe,
                'date_heure_demande' => $d->date_heure_demande,
                'statut_code' => $d->statut?->code,
                'statut_libelle' => $d->statut?->libelle,
                'etape_courante' => $d->etapeCourante ? [
                    'id' => $d->etapeCourante->id,
                    'ordre' => $d->etapeCourante->ordre,
                    'libelle' => $d->etapeCourante->libelle,
                ] : null,
                'peut_agir' => in_array((int) $d->etape_circuit_courant, $etapeIdsUser, true)
                    && $this->peutValiderEtapePourDemande($utilisateur, $d, $d->etapeCourante),
            ];
        });

        $circuitComplet = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->orderBy('ordre')
            ->get();

        $departements = \App\Models\Departement::orderBy('libelle')->get(['id', 'libelle']);
        $postes = \App\Models\Poste::orderBy('libelle')->get(['id', 'libelle']);

        return Inertia::render('Conges/ValidationsAbsences', [
            'demandes' => $demandes,
            'filtre' => $filtre,
            'circuitComplet' => $circuitComplet,
            'departements' => $departements,
            'postes' => $postes,
            'filtres' => [
                'date_min' => $dateMin,
                'date_max' => $dateMax,
                'departement_id' => $departementId,
                'poste_id' => $posteId,
                'recherche' => $recherche,
            ],
        ]);
    }

    public function traiter(Request $request, $id)
    {
        $utilisateur = auth()->user();
        $etapesUser = $this->etapesUtilisateur($utilisateur);

        if ($etapesUser->isEmpty()) {
            abort(403, 'Accès non autorisé.');
        }

        $validated = $request->validate([
            'decision' => ['required', Rule::in(['VALIDER', 'REFUSER'])],
            'commentaire' => 'nullable|string|max:1000',
        ]);

        if ($validated['decision'] === 'REFUSER' && trim((string) ($validated['commentaire'] ?? '')) === '') {
            return back()->withErrors([
                'commentaire' => 'Un commentaire est obligatoire en cas de refus.',
            ]);
        }

        $demande = DemandeAbsence::with([
            'personnel.utilisateur',
            'typeAbsence',
            'statut',
            'etapeCourante',
        ])->findOrFail((int) $id);

        if (in_array($demande->statut?->code, self::STATUTS_CLOTURES, true)) {
            return back()->with('error', 'Cette demande a déjà été traitée.');
        }

        $etapeCourante = $demande->etapeCourante;
        if (!$etapeCourante || !$etapesUser->contains('id', $etapeCourante->id)) {
            return back()->with('error', 'Cette demande n\'est pas à votre étape de validation.');
        }

        if ((int) $demande->id_personnel === (int) $utilisateur->id_personnel) {
            return back()->with('error', 'Vous ne pouvez pas valider votre propre demande.');
        }

        DB::transaction(function () use ($demande, $etapeCourante, $validated, $utilisateur) {
            // 1. REFUS -> statut REFUSE et sortie du circuit (null)
            if ($validated['decision'] === 'REFUSER') {
                $statutRefuse = StatutAbsence::where('code', 'REFUSE')->firstOrFail();

                $demande->update([
                    'id_statut' => $statutRefuse->id,
                    'etape_circuit_courant' => null,
                ]);

                DB::table('historique_statut_demande_absence')->insert([
                    'id_demande' => $demande->id,
                    'id_statut' => $statutRefuse->id,
                    'etape_circuit_courant' => $etapeCourante->id,
                    'date_heure' => now(),
                    'id_responsable' => $utilisateur->id_personnel,
                    'commentaire' => trim((string) $validated['commentaire']),
                ]);

                return;
            }

            // 2. VALIDATION -> vérifier s'il existe une étape suivante
            $roleIdDemandeur = (int) (
                $demande->personnel?->utilisateur?->id_role
                ?? $demande->personnel?->utilisateur?->role?->id
            );

            // Saute automatiquement l'étape RH si le demandeur est RH, et passe directement à Direction
            $etapeSuivante = CircuitValidation::prochaineEtapeApplicable(
                'ABSENCE',
                $demande->personnel,
                (int) $etapeCourante->ordre
            );

            if ($etapeSuivante) {
                // Validation intermédiaire : au moins une validation a eu lieu -> EN_COURS
                $statutEnCours = StatutAbsence::where('code', 'EN_COURS')->firstOrFail();

                $demande->update([
                    'id_statut' => $statutEnCours->id,
                    'etape_circuit_courant' => $etapeSuivante->id,
                ]);

                DB::table('historique_statut_demande_absence')->insert([
                    'id_demande' => $demande->id,
                    'id_statut' => $statutEnCours->id,
                    'etape_circuit_courant' => $etapeCourante->id,
                    'date_heure' => now(),
                    'id_responsable' => $utilisateur->id_personnel,
                    'commentaire' => $validated['commentaire'] ?: "Validé à l'étape : {$etapeCourante->libelle}",
                ]);
            } else {
                // Validation finale : statut VALIDE, etape_circuit_courant = null
                $statutValide = StatutAbsence::where('code', 'VALIDE')->firstOrFail();

                $demande->update([
                    'id_statut' => $statutValide->id,
                    'etape_circuit_courant' => null,
                ]);

                DB::table('historique_statut_demande_absence')->insert([
                    'id_demande' => $demande->id,
                    'id_statut' => $statutValide->id,
                    'etape_circuit_courant' => $etapeCourante->id,
                    'date_heure' => now(),
                    'id_responsable' => $utilisateur->id_personnel,
                    'commentaire' => $validated['commentaire'] ?: "Validation finale ({$etapeCourante->libelle})",
                ]);

                // Déduction du solde de congés uniquement si type = CONGE et validation finale
                if ($demande->typeAbsence?->code === 'CONGE') {
                    $joursADeduire = $this->calculerNombreJours($demande);
                    $annee = Carbon::parse($demande->date_debut)->year;

                    $solde = SoldeConge::lockForUpdate()
                        ->where('id_personnel', $demande->id_personnel)
                        ->where('annee', $annee)
                        ->first();

                    if ($solde) {
                        $solde->increment('solde_pris', $joursADeduire);
                    }
                }
            }
        });

        $msg = $validated['decision'] === 'VALIDER'
            ? 'La demande a été validée avec succès.'
            : 'La demande a été refusée.';

        return back()->with('success', $msg);
    }

    // Méthode helper dans ValidationAbsenceController
    private function peutValiderEtapePourDemande($utilisateur, DemandeAbsence $demande, ?CircuitValidation $etape): bool
    {
        if (!$etape || in_array($demande->statut?->code, self::STATUTS_CLOTURES, true)) {
            return false;
        }

        // Interdiction de valider sa propre demande
        if ((int) $demande->id_personnel === (int) $utilisateur->id_personnel) {
            return false;
        }

        $etape->loadMissing('roleResponsable');

        // Cas 1 : Étape Chef hiérarchique -> seul le chef hiérarchique direct du demandeur peut agir
        if (CircuitValidation::estEtapeChefHierarchique($etape)) {
            $idChefDemandeur = $demande->personnel?->id_chef_hierarchique;
            return !empty($idChefDemandeur)
                && (int) $idChefDemandeur === (int) $utilisateur->id_personnel;
        }

        // Cas 2 : Autre étape -> vérifier que l'utilisateur porte le rôle responsable de l'étape
        $roleIdUser = $utilisateur->id_role ?? $utilisateur->role?->id;
        return $roleIdUser !== null && (int) $etape->id_role_responsable === (int) $roleIdUser;
    }
}
