<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CircuitValidation;
use App\Models\DemandeAbsence;
use App\Models\StatutAbsence;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use App\Http\Controllers\Admin\Carbon;

class CircuitValidationController extends Controller
{
    public function index(Request $request)
    {
        $circuitsDisponibles = CircuitValidation::query()
            ->select('circuit')
            ->distinct()
            ->orderBy('circuit')
            ->pluck('circuit')
            ->map(fn ($c) => strtoupper(trim((string) $c)))
            ->filter()
            ->values()
            ->all();

        $circuitDemande = strtoupper(trim((string) $request->input('circuit', '')));
        $circuitActif = $circuitDemande !== ''
            ? $circuitDemande
            : ($circuitsDisponibles[0] ?? '');

        if ($circuitActif !== '' && !in_array($circuitActif, $circuitsDisponibles, true)) {
            $circuitsDisponibles[] = $circuitActif;
        }

        $etapes = $circuitActif !== ''
            ? CircuitValidation::with('roleResponsable')
                ->where('circuit', $circuitActif)
                ->orderBy('ordre')
                ->orderBy('id')
                ->get()
            : collect();

        $roles = Role::orderBy('libelle')->get(['id', 'code', 'libelle']);

        $nbDemandesEnCours = $circuitActif === 'ABSENCE'
            ? DemandeAbsence::whereHas('statut', fn ($q) => $q->where('code', 'EN_COURS'))->count()
            : 0;

        return Inertia::render('Admin/CircuitValidation', [
            'circuitActif' => $circuitActif,
            'circuitsDisponibles' => $circuitsDisponibles,
            'etapes' => $etapes,
            'roles' => $roles,
            'circuitVerrouille' => $nbDemandesEnCours > 0,
            'nbDemandesEnCours' => $nbDemandesEnCours,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'circuit' => 'required|string|max:30',
            'libelle' => 'required|string|max:120',
            'id_role_responsable' => 'required|exists:role,id',
            'est_actif' => 'required|boolean',
            'ordre' => 'nullable|integer|min:1',
        ]);

        $circuit = strtoupper(trim($validated['circuit']));
        if ($this->aDesDemandesEnCours($circuit)) {
            return back()->with(
                'error',
                "Modification impossible : des demandes sont actuellement en cours de validation sur le circuit {$circuit}."
            );
        }
        $maxOrdre = (int) CircuitValidation::where('circuit', $circuit)->max('ordre');
        $ordreCible = !empty($validated['ordre']) ? (int) $validated['ordre'] : ($maxOrdre + 1);

        if ($ordreCible > $maxOrdre + 1) {
            $ordreCible = $maxOrdre + 1;
        }

        DB::transaction(function () use ($circuit, $validated, $ordreCible) {
            $existe = CircuitValidation::where('circuit', $circuit)
                ->where('ordre', $ordreCible)
                ->exists();

            if ($existe) {
                $aDecaler = CircuitValidation::where('circuit', $circuit)
                    ->where('ordre', '>=', $ordreCible)
                    ->orderByDesc('ordre')
                    ->get();

                foreach ($aDecaler as $item) {
                    $item->update(['ordre' => $item->ordre + 1]);
                }
            }

            CircuitValidation::create([
                'circuit' => $circuit,
                'libelle' => trim($validated['libelle']),
                'id_role_responsable' => (int) $validated['id_role_responsable'],
                'est_actif' => (bool) $validated['est_actif'],
                'ordre' => $ordreCible,
            ]);
        });
        $this->realignerDemandesEnAttente($circuit);

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape ajoutée au circuit {$circuit}.");
    }

    public function update(Request $request, $id)
    {
        $etape = CircuitValidation::findOrFail((int) $id);

        $validated = $request->validate([
            'libelle' => 'required|string|max:120',
            'id_role_responsable' => 'required|exists:role,id',
            'est_actif' => 'required|boolean',
            'ordre' => 'required|integer|min:1',
        ]);

        $circuit = $etape->circuit;
        if ($this->aDesDemandesEnCours($circuit)) {
            return back()->with(
                'error',
                "Modification impossible : des demandes sont actuellement en cours de validation sur le circuit {$circuit}."
            );
        }
        $ancienOrdre = (int) $etape->ordre;
        $totalEtapes = (int) CircuitValidation::where('circuit', $circuit)->count();
        $nouvelOrdre = min((int) $validated['ordre'], max(1, $totalEtapes));

        DB::transaction(function () use ($etape, $circuit, $ancienOrdre, $nouvelOrdre, $validated) {
            if ($nouvelOrdre !== $ancienOrdre) {
                // Libérer temporairement l'ordre de l'étape courante via un ordre négatif temporaire
                $etape->update(['ordre' => -1 * $etape->id]);

                if ($nouvelOrdre < $ancienOrdre) {
                    // Décaler vers le bas (+1) les étapes situées entre nouvelOrdre et ancienOrdre - 1
                    $aDecaler = CircuitValidation::where('circuit', $circuit)
                        ->where('id', '!=', $etape->id)
                        ->whereBetween('ordre', [$nouvelOrdre, $ancienOrdre - 1])
                        ->orderByDesc('ordre')
                        ->get();

                    foreach ($aDecaler as $item) {
                        $item->update(['ordre' => $item->ordre + 1]);
                    }
                } else {
                    // Décaler vers le haut (-1) les étapes situées entre ancienOrdre + 1 et nouvelOrdre
                    $aDecaler = CircuitValidation::where('circuit', $circuit)
                        ->where('id', '!=', $etape->id)
                        ->whereBetween('ordre', [$ancienOrdre + 1, $nouvelOrdre])
                        ->orderBy('ordre')
                        ->get();

                    foreach ($aDecaler as $item) {
                        $item->update(['ordre' => $item->ordre - 1]);
                    }
                }
            }

            $etape->update([
                'libelle' => trim($validated['libelle']),
                'id_role_responsable' => (int) $validated['id_role_responsable'],
                'est_actif' => (bool) $validated['est_actif'],
                'ordre' => $nouvelOrdre,
            ]);
        });
        $this->realignerDemandesEnAttente($circuit);

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape mise à jour dans le circuit {$circuit}.");
    }

    public function destroy($id)
    {
        $etape = CircuitValidation::findOrFail((int) $id);
        $circuit = $etape->circuit;
        if ($this->aDesDemandesEnCours($circuit)) {
            return back()->with(
                'error',
                "Modification impossible : des demandes sont actuellement en cours de validation sur le circuit {$circuit}."
            );
        }

        $dejaUtilisee = DB::table('historique_statut_demande_absence')
            ->where('etape_circuit_courant', $etape->id)
            ->exists();

        if ($dejaUtilisee) {
            return back()->with(
                'error',
                "Cette étape apparaît déjà dans l'historique des validations. Désactivez-la (« Inactif ») au lieu de la supprimer."
            );
        }

        DB::transaction(function () use ($etape, $circuit) {
            $etape->delete();

            // Renuméroter proprement 1, 2, 3... pour maintenir l'ordre continu
            $restantes = CircuitValidation::where('circuit', $circuit)
                ->orderBy('ordre')
                ->orderBy('id')
                ->get();

            $compteur = 1;
            foreach ($restantes as $item) {
                if ((int) $item->ordre !== $compteur) {
                    $item->update(['ordre' => $compteur]);
                }
                $compteur++;
            }
        });
        $this->realignerDemandesEnAttente($circuit);

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape supprimée du circuit {$circuit}.");
    }

    private function aDesDemandesEnCours(string $circuit): bool
    {
        if ($circuit === 'ABSENCE') {
            return DemandeAbsence::whereHas('statut', fn ($q) => $q->where('code', 'EN_COURS'))
                ->exists();
        }

        // Prévu pour les futurs circuits (ex: MISSION)
        return false;
    }

    private function realignerDemandesEnAttente(string $circuit): void
    {
        if ($circuit !== 'ABSENCE') {
            return;
        }

        $demandesEnAttente = DemandeAbsence::with(['personnel.utilisateur.role', 'typeAbsence'])
            ->whereHas('statut', fn ($q) => $q->where('code', 'EN_ATTENTE'))
            ->get();

        $statutValide = StatutAbsence::where('code', 'VALIDE')->first();

        foreach ($demandesEnAttente as $demande) {
            $etape = CircuitValidation::prochaineEtapeApplicable('ABSENCE', $demande->personnel, 0);

            if ($etape === null && $statutValide) {
                // Plus aucune étape applicable -> auto-validation
                $demande->update([
                    'id_statut' => $statutValide->id,
                    'etape_circuit_courant' => null,
                ]);

                if ($demande->typeAbsence?->code === 'CONGE' && $demande->date_debut) {
                    $debut = Carbon::parse($demande->date_debut)->startOfDay();
                    $fin = $demande->date_fin ? Carbon::parse($demande->date_fin)->startOfDay() : $debut->copy();
                    $joursADeduire = (float) ($debut->diffInDays($fin) + 1);

                    $solde = SoldeConge::lockForUpdate()
                        ->where('id_personnel', $demande->id_personnel)
                        ->where('annee', $debut->year)
                        ->first();

                    if ($solde) {
                        $solde->increment('solde_pris', $joursADeduire);
                    }
                }
            } else {
                $demande->update([
                    'etape_circuit_courant' => $etape?->id,
                ]);
            }
        }
    }

}
