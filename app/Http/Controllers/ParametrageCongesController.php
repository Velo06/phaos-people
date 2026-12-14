<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Services\ParametresCongesService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ParametrageCongesController extends Controller
{
    public function __construct(private readonly ParametresCongesService $service)
    {
    }

    public function index()
    {
        return Inertia::render('RH/ParametrageConges', [
            'parametres' => $this->service->lire(),
        ]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'solde_initial' => 'required|numeric|min:0|max:365',
            'anciennete_minimale_mois' => 'required|integer|min:0|max:120',
            'acquisition_mensuelle' => 'required|numeric|min:0|max:31',
            'plafond_annuel' => 'required|numeric|min:0|max:365',
            'delais_prevenance' => 'required|array|min:1',
            'delais_prevenance.*.max_jours' => 'required|numeric|min:0.5|max:999',
            'delais_prevenance.*.preavis_jours' => 'required|integer|min:0|max:730',
            'delais_prevenance.*.label' => 'nullable|string|max:255',
        ]);

        $this->service->enregistrer($validated);

        return back()->with('success', 'Paramètres de congés enregistrés avec effet immédiat.');
    }
}