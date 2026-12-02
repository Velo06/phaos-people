<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CircuitValidation;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CircuitValidationController extends Controller
{
    public function index(Request $request)
    {
        $circuitsDisponibles = CircuitValidation::query()
            ->select('circuit')
            ->distinct()
            ->orderBy('circuit')
            ->pluck('circuit')
            ->toArray();

        if (!in_array('ABSENCE', $circuitsDisponibles, true)) {
            array_unshift($circuitsDisponibles, 'ABSENCE');
        }
        if (!in_array('MISSION', $circuitsDisponibles, true)) {
            $circuitsDisponibles[] = 'MISSION';
        }

        $circuitActif = strtoupper(trim((string) $request->input('circuit', $circuitsDisponibles[0] ?? 'ABSENCE')));

        $etapes = CircuitValidation::with('roleResponsable')
            ->where('circuit', $circuitActif)
            ->orderBy('ordre')
            ->orderBy('id')
            ->get();

        $roles = Role::orderBy('libelle')->get(['id', 'code', 'libelle']);

        return Inertia::render('Admin/CircuitValidation', [
            'circuitActif' => $circuitActif,
            'circuitsDisponibles' => $circuitsDisponibles,
            'etapes' => $etapes,
            'roles' => $roles,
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

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape ajoutée au circuit {$circuit}.");
    }

    public function update(Request $request, $id)
    {
        $etape = CircuitValidation::findOrFail((int) $id);

        $validated = $request->validate([
            'libelle' => 'required|string|max:120',
            'id_role_responsable' => 'required|exists:roles,id',
            'est_actif' => 'required|boolean',
            'ordre' => 'required|integer|min:1',
        ]);

        $circuit = $etape->circuit;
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

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape mise à jour dans le circuit {$circuit}.");
    }

    public function destroy($id)
    {
        $etape = CircuitValidation::findOrFail((int) $id);
        $circuit = $etape->circuit;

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

        return redirect()
            ->route('admin.circuit-validation.index', ['circuit' => $circuit])
            ->with('success', "Étape supprimée du circuit {$circuit}.");
    }
}