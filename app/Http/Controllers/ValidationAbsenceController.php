<?php

namespace App\Http\Controllers;

use App\Models\CircuitValidation;
use App\Models\DemandeAbsence;
use App\Models\SoldeConge;
use App\Models\StatutAbsence;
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

    private function etapesUtilisateur($utilisateur)
    {
        $roleId = $this->roleIdUtilisateur($utilisateur);

        if (!$roleId) {
            return collect();
        }

        return CircuitValidation::where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->where('id_role_responsable', $roleId)
            ->orderBy('ordre')
            ->get();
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

        $query = DemandeAbsence::with([
            'personnel',
            'typeAbsence',
            'typePermission',
            'interim',
            'statut',
            'etapeCourante.roleResponsable',
        ])->orderByDesc('date_heure_demande');

        if ($filtre === 'a_traiter') {
            $query->whereNotNull('etape_circuit_courant')
                  ->whereIn('etape_circuit_courant', $etapeIdsUser)
                  ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES));
        } else {
            $query->where(function ($q) use ($utilisateur) {
                $q->whereHas('historiques', fn ($h) => $h->where('id_responsable', $utilisateur->id_personnel))
                  ->orWhereHas('statut', fn ($s) => $s->whereIn('code', self::STATUTS_CLOTURES));
            });
        }

        $demandes = $query->get()->map(function ($d) use ($etapeIdsUser, $utilisateur) {
            $estCloturee = in_array($d->statut?->code, self::STATUTS_CLOTURES, true);

            return [
                'id' => $d->id,
                'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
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
                'peut_agir' => !$estCloturee
                    && $d->etape_circuit_courant !== null
                    && in_array((int) $d->etape_circuit_courant, $etapeIdsUser, true)
                    && (int) $d->id_personnel !== (int) $utilisateur->id_personnel,
            ];
        });

        $circuitComplet = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->orderBy('ordre')
            ->get();

        return Inertia::render('Conges/ValidationsAbsences', [
            'demandes' => $demandes,
            'filtre' => $filtre,
            'circuitComplet' => $circuitComplet,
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

        $demande = DemandeAbsence::with(['typeAbsence', 'statut', 'etapeCourante'])->findOrFail((int) $id);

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
            $etapeSuivante = $etapeCourante->etapeSuivante();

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
}