<?php

namespace App\Http\Controllers;

use App\Models\ModeleDocumentEntreprise;
use App\Models\TypeDocument;
use App\Services\DocumentEntrepriseCircuitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class ModeleDocumentController extends Controller
{
    public function __construct(
        private readonly DocumentEntrepriseCircuitService $circuitService
    ) {}

    private function estRh($user): bool
    {
        if (!$user) {
            return false;
        }

        $roleCode = strtoupper(trim((string) ($user->role?->code ?? $user->role?->libelle ?? '')));
        return in_array($roleCode, ['RH', 'ADMIN', 'SUPERADMIN'], true);
    }

    public function index()
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $typesEntreprise = TypeDocument::with('modeleEntreprise')
            ->whereRaw("LOWER(TRIM(origine)) = 'entreprise'")
            ->orderBy('id')
            ->get();

        return Inertia::render('RH/ModelesDocuments', [
            'typesDocuments' => $typesEntreprise,
        ]);
    }

    public function store(Request $request, $idTypeDocument)
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $request->validate([
            'modele' => ['required', 'file', 'mimes:docx,zip', 'max:10240'],
        ]);

        $file = $request->file('modele');
        if (strtolower((string) $file->getClientOriginalExtension()) !== 'docx') {
            return back()->withErrors([
                'modele' => 'Le fichier doit obligatoirement avoir l’extension .docx.',
            ]);
        }

        $typeDoc = TypeDocument::findOrFail((int) $idTypeDocument);

        if (strtolower(trim((string) $typeDoc->origine)) !== 'entreprise') {
            return back()->with('error', 'Ce type de document n\'est pas d\'origine entreprise.');
        }

        $dossier = 'modeles_documents_entreprise';
        $nomStockage = 'type_' . $typeDoc->id . '_' . now()->format('YmdHis') . '.docx';
        $chemin = $file->storeAs($dossier, $nomStockage, 'local');

        $ancienChemin = ModeleDocumentEntreprise::where('id_type_document', $typeDoc->id)->value('chemin_fichier');

        DB::transaction(function () use ($typeDoc, $file, $chemin) {
            ModeleDocumentEntreprise::updateOrCreate(
                ['id_type_document' => $typeDoc->id],
                [
                    'nom_fichier_original' => $file->getClientOriginalName(),
                    'chemin_fichier' => $chemin,
                    'modifie_par' => auth()->id(),
                    'date_modification' => now(),
                ]
            );
        });

        if ($ancienChemin && $ancienChemin !== $chemin && Storage::disk('local')->exists($ancienChemin)) {
            Storage::disk('local')->delete($ancienChemin);
        }

        return back()->with('success', "Le modèle `.docx` pour « {$typeDoc->libelle} » a été enregistré.");
    }

    public function telecharger($idTypeDocument)
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $typeDoc = TypeDocument::with('modeleEntreprise')->findOrFail((int) $idTypeDocument);
        $modele = $typeDoc->modeleEntreprise;

        if (!$modele || !Storage::disk('local')->exists($modele->chemin_fichier)) {
            abort(404, 'Aucun fichier modèle enregistré pour ce type de document.');
        }

        return Storage::disk('local')->download(
            $modele->chemin_fichier,
            $modele->nom_fichier_original ?: ('modele_' . str()->slug($typeDoc->libelle) . '.docx')
        );
    }
}