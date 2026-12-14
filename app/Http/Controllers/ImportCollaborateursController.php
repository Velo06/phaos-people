<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Services\ImportCollaborateursCsvService;
use Illuminate\Http\Request;

class ImportCollaborateursController extends Controller
{
    public function __construct(
        private readonly ImportCollaborateursCsvService $importService
    ) {
    }

    public function store(Request $request)
    {
        $request->validate([
            'fichier_csv' => 'required|file|mimes:csv,txt|max:10240',
        ]);

        try {
            $resultat = $this->importService->importer($request->file('fichier_csv'));

            return back()->with(
                'success',
                "Import terminé : {$resultat['crees']} compte(s) collaborateur(s) créé(s)."
            );
        } catch (\Throwable $e) {
            return back()
                ->withInput()
                ->withErrors([
                    'csv' => 'Import annulé (aucune donnée enregistrée) : ' . $e->getMessage(),
                ]);
        }
    }
}