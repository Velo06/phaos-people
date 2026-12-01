<?php

namespace App\Http\Controllers;

use App\Models\CircuitValidation;
use App\Models\DemandeAbsence;
use App\Models\SoldeConge;
use App\Models\StatutAbsence;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class ValidationAbsenceController extends Controller
{
    private function etapesUtilisateur($user)
    {
        if (!$user || !$user->id_role) {
            return collect();
        }

        return CircuitValidation::where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->where('id_role_responsable', $user->id_role)
            ->orderBy('ordre')
            ->get();
    }

    public function index(Request $request)
    {
        $user = auth()->user();
        $etapesUser = $this->etapesUtilisateur($user);

        // Vérification portail : accès uniquement si id_role_responsable existe dans circuit_validation
        if ($etapesUser->isEmpty()) {
            abort(403, 'Vous n\'êtes responsable d\'aucune étape dans le circuit de validation des absences.');
        }

        $etapeIdsUser = $etapesUser->pluck('id')->all();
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
            $query->whereIn('etape_circuit_courant', $etapeIdsUser)
                  ->whereHas('statut', fn ($q) => $q->whereNotIn('code', ['VALIDE', 'VALIDE_RH', 'REFUSE']));
        } else {
            // Demandes déjà traitées par cet utilisateur ou terminées
            $query->where(function ($q) use ($user) {
                $q->whereHas('historiques', fn ($h) => $h->where('id_responsable', $user->id_personnel))
                  ->orWhereHas('statut', fn ($s) => $s->whereIn('code', ['VALIDE', 'VALIDE_RH', 'REFUSE']));
            });
        }

        $demandes = $query->get()->map(function ($d) use ($etapeIdsUser, $user) {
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
                'nombre_jours' => $d->nombre_jours,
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
                    && (int) $d->id_personnel !== (int) $user->id_personnel,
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
        $user = auth()->user();
        $etapesUser = $this->etapesUtilisateur($user);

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

        // Vérifier que l'étape courante de la demande appartient bien au rôle de l'utilisateur
        $etapeCourante = $demande->etapeCourante;
        if (!$etapeCourante || !$etapesUser->contains('id', $etapeCourante->id)) {
            return back()->with('error', 'Cette demande n\'est pas à votre étape de validation.');
        }

        if ((int) $demande->id_personnel === (int) $user->id_personnel) {
            return back()->with('error', 'Vous ne pouvez pas valider votre propre demande.');
        }

        DB::transaction(function () use ($demande, $etapeCourante, $validated, $user) {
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
                    'id_responsable' => $user->id_personnel,
                    'commentaire' => trim((string) $validated['commentaire']),
                ]);

                return;
            }

            // Décision = VALIDER : chercher l'étape active suivante du circuit
            $etapeSuivante = $etapeCourante->etapeSuivante();

            if ($etapeSuivante) {
                // Validation intermédiaire -> passe à l'étape suivante
                $statutIntermediaire = StatutAbsence::where('code', 'VALIDE_MANAGER')->first()
                    ?? StatutAbsence::where('code', 'EN_ATTENTE')->firstOrFail();

                $demande->update([
                    'id_statut' => $statutIntermediaire->id,
                    'etape_circuit_courant' => $etapeSuivante->id,
                ]);

                DB::table('historique_statut_demande_absence')->insert([
                    'id_demande' => $demande->id,
                    'id_statut' => $statutIntermediaire->id,
                    'etape_circuit_courant' => $etapeCourante->id,
                    'date_heure' => now(),
                    'id_responsable' => $user->id_personnel,
                    'commentaire' => $validated['commentaire'] ?? "Validé à l'étape : {$etapeCourante->libelle}",
                ]);
            } else {
                // Dernière étape validée -> validation finale
                $statutFinal = StatutAbsence::whereIn('code', ['VALIDE', 'VALIDE_RH'])
                    ->orderByRaw("CASE WHEN code = 'VALIDE' THEN 1 ELSE 2 END")
                    ->firstOrFail();

                $demande->update([
                    'id_statut' => $statutFinal->id,
                    'etape_circuit_courant' => null,
                ]);

                DB::table('historique_statut_demande_absence')->insert([
                    'id_demande' => $demande->id,
                    'id_statut' => $statutFinal->id,
                    'etape_circuit_courant' => $etapeCourante->id,
                    'date_heure' => now(),
                    'id_responsable' => $user->id_personnel,
                    'commentaire' => $validated['commentaire'] ?? "Validation finale ({$etapeCourante->libelle})",
                ]);

                // Décompter le solde de congés si la demande est de type CONGE
                if ($demande->typeAbsence?->code === 'CONGE') {
                    $annee = \Carbon\Carbon::parse($demande->date_debut)->year;
                    $solde = SoldeConge::firstOrCreate(
                        ['id_personnel' => $demande->id_personnel, 'annee' => $annee],
                        ['solde_acquis' => 0, 'solde_pris' => 0, 'reliquat_precedent' => 0]
                    );
                    $solde->increment('solde_pris', (float) $demande->nombre_jours);
                }
            }
        });

        $msg = $validated['decision'] === 'VALIDER'
            ? 'La demande a été validée avec succès.'
            : 'La demande a été refusée.';

        return back()->with('success', $msg);
    }
}