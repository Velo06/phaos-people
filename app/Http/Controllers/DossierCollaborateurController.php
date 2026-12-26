<?php

namespace App\Http\Controllers;

use App\Models\CategorieDocument;
use App\Models\Utilisateur;
use App\Models\DocumentCollaborateur;
use App\Models\Personnel;
use App\Models\TypeDocument;
use App\Services\DocumentEntrepriseCircuitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use PhpOffice\PhpWord\TemplateProcessor;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class DossierCollaborateurController extends Controller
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

    private function autoriserConsultation($user, int $idPersonnel): void
    {
        $estProprietaire = (int) ($user->id_personnel ?? 0) === $idPersonnel;
        $estRh = $this->estRh($user);

        if (!$estProprietaire && !$estRh) {
            abort(403, 'Accès non autorisé à ce dossier collaborateur.');
        }
    }

    private function calculerCompletude(Personnel $personnel, $typesObligatoires = null): array
    {
        $typesObligatoires = $typesObligatoires ?? TypeDocument::where('est_obligatoire', true)->get();
        $docsParType = $personnel->documents->groupBy('id_type_document');

        $totalRequis = 0;
        $totalFourni = 0;

        foreach ($typesObligatoires as $typeDoc) {
            $requis = max(1, (int) ($typeDoc->nombre_requis ?? 1));
            $existants = ($docsParType[$typeDoc->id] ?? collect())->count();
            $totalRequis += $requis;
            $totalFourni += min($existants, $requis);
        }

        $pourcentage = $totalRequis > 0 ? (int) round(($totalFourni / $totalRequis) * 100) : 0;
        $estComplet = $totalRequis > 0 && $totalFourni >= $totalRequis;

        return [
            'totalRequis' => $totalRequis,
            'totalFourni' => $totalFourni,
            'pourcentage' => $pourcentage,
            'estComplet' => $estComplet,
        ];
    }

    /**
     * Régénère le fichier .docx d'un DocumentCollaborateur avec les valeurs actuelles de documents_variables
     */
    private function regenererDocxDepuisVariables(DocumentCollaborateur $document): void
{
    $document->loadMissing([
        'personnel.posteActuel',
        'personnel.departement',
        'typeDocument.modeleEntreprise',
        'signataireDirection', // assurez-vous d'avoir cette relation belongsTo(Personnel::class, 'id_signataire_direction')
    ]);

    $modele = $document->typeDocument?->modeleEntreprise;
    if (!$modele || !Storage::disk('local')->exists($modele->chemin_fichier)) {
        return;
    }

    $cheminModeleAbsolu = Storage::disk('local')->path($modele->chemin_fichier);
    $cheminCibleRelatif = ($document->statut_circuit === 'SIGNE_DIRECTION' && $document->fichier_signe)
        ? $document->fichier_signe
        : $document->chemin_fichier;
    $cheminSortieAbsolu = Storage::disk('public')->path($cheminCibleRelatif);

    $personnel = $document->personnel;
    $variablesDb = $this->circuitService->getDictionnaireVariables((int) $document->id);
    $signataire = $document->signataireDirection;

    $valeurs = array_merge([
        'nom' => $personnel?->nom ?? '',
        'prenom' => $personnel?->prenom ?? '',
        'nom_complet' => trim(($personnel?->prenom ?? '') . ' ' . ($personnel?->nom ?? '')),
        'matricule' => $personnel?->matricule ?? 'Non attribué',
        'poste' => $personnel?->posteActuel?->libelle ?? 'Non défini',
        'departement' => $personnel?->departement?->libelle ?? 'Non défini',
        'date_entree' => $personnel?->date_entree ?? 'Non définie',
        'date_generation' => now()->format('d/m/Y'),
        'date_lecture' => $document->date_lecture,
        'date_approbation' => $document->date_approbation,
        'date_signature' => $document->date_signature_direction
            ? \Illuminate\Support\Carbon::parse($document->date_signature_direction)->format('d/m/Y H:i')
            : '',
        'signataire_direction' => $signataire
            ? trim(($signataire->prenom ?? '') . ' ' . ($signataire->nom ?? ''))
            : '',
    ], $variablesDb);

    $valeursFormatees = [];
    foreach ($valeurs as $cle => $val) {
        $valStr = $val !== null ? (string) $val : '';
        $valeursFormatees[$cle] = $valStr;
        $cleUnderscore = str_replace('.', '_', $cle);
        if ($cleUnderscore !== $cle) {
            $valeursFormatees[$cleUnderscore] = $valStr;
        }
    }

    $templateProcessor = new TemplateProcessor($cheminModeleAbsolu);
    $templateProcessor->setValues($valeursFormatees);

    // Si le modèle .docx contient une balise image ${signature_image} et que le signataire a une signature
    if ($signataire && !empty($signataire->signature) && Storage::disk('local')->exists($signataire->signature)) {
        $cheminSignatureAbsolu = Storage::disk('local')->path($signataire->signature);
        foreach (['signature_image', 'signature.direction_image'] as $baliseImg) {
            try {
                $templateProcessor->setImageValue($baliseImg, [
                    'path' => $cheminSignatureAbsolu,
                    'width' => 140,
                    'height' => 60,
                    'ratio' => true,
                ]);
            } catch (\Throwable) {
                // Ignore si la balise image n'est pas présente dans ce modèle
            }
        }
    }

    $templateProcessor->saveAs($cheminSortieAbsolu);
}

    /**
     * Portail RH : Liste de tous les collaborateurs avec leur taux de complétude
     */
    public function index(Request $request)
    {
        $user = auth()->user();

        if (!$this->estRh($user)) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $typesObligatoires = TypeDocument::where('est_obligatoire', true)->get();

        $search = trim((string) $request->input('search', ''));
        $departementId = $request->input('departement_id');
        $posteId = $request->input('poste_id');
        $statut = $request->input('statut');

        $query = Personnel::with(['posteActuel', 'departement', 'documents'])
            ->orderBy('nom')
            ->orderBy('prenom');

        if ($search !== '') {
            $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $search) . '%';
            $query->where(function ($q) use ($like) {
                $q->where('nom', 'ILIKE', $like)
                    ->orWhere('prenom', 'ILIKE', $like)
                    ->orWhere('matricule', 'ILIKE', $like)
                    ->orWhere('email_pro', 'ILIKE', $like)
                    ->orWhereRaw("CONCAT_WS(' ', prenom, nom) ILIKE ?", [$like])
                    ->orWhereRaw("CONCAT_WS(' ', nom, prenom) ILIKE ?", [$like]);
            });
        }

        if (!empty($departementId)) {
            $query->where('id_departement', (int) $departementId);
        }

        if (!empty($posteId)) {
            $query->where('id_poste_actuel', (int) $posteId);
        }

        if (in_array($statut, ['actif', 'inactif'], true)) {
            $query->where('statut', $statut);
        }

        $collaborateurs = $query->get()->map(function ($personnel) use ($typesObligatoires) {
            return [
                'id' => $personnel->id,
                'matricule' => $personnel->matricule,
                'nom' => $personnel->nom,
                'prenom' => $personnel->prenom,
                'email' => $personnel->email ?? $personnel->email_pro ?? null,
                'poste' => $personnel->posteActuel?->libelle ?? 'Non défini',
                'departement' => $personnel->departement?->libelle ?? 'Non défini',
                'date_entree' => $personnel->date_entree,
                'statut' => $personnel->statut ?? 'actif',
                'completude' => $this->calculerCompletude($personnel, $typesObligatoires),
            ];
        });

        $departements = \App\Models\Departement::orderBy('libelle')->get(['id', 'libelle']);
        $postes = \App\Models\Poste::orderBy('libelle')->get(['id', 'libelle']);

        $totalActifs = Utilisateur::whereHas('personnel', fn ($pq) => $pq->where('statut', 'actif'))->count();
        $totalInactifs = Utilisateur::whereHas('personnel', fn ($pq) => $pq->where('statut', 'inactif'))->count();

        return Inertia::render('Collaborateurs/Index', [
            'collaborateurs' => $collaborateurs,
            'departements' => $departements,
            'postes' => $postes,
            'filters' => [
                'search' => $search,
                'departement_id' => $departementId,
                'poste_id' => $posteId,
                'statut' => in_array($statut, ['actif', 'inactif'], true) ? $statut : '',
            ],
            'actifs' => $totalActifs,
            'inactifs' => $totalInactifs,
        ]);
    }

    /**
     * Consultation et gestion du dossier numérique d'un collaborateur
     */
    public function show($idPersonnel)
{
    $idPersonnel = (int) $idPersonnel;
    $user = auth()->user();

    $this->autoriserConsultation($user, $idPersonnel);

    $personnel = Personnel::with([
        'posteActuel',
        'departement',
        'documents.typeDocument',
        'documents.variables',
    ])->findOrFail($idPersonnel);

    $toutesCategories = CategorieDocument::with(['typesDocument' => function ($query) {
        $query->orderBy('id');
    }])->orderBy('id')->get();

    $estProprietaire = (int) ($user->id_personnel ?? 0) === $idPersonnel;
    $estRh = $this->estRh($user);
    $now = now();

    $documentsExistants = $personnel->documents->map(function ($doc) use ($estProprietaire, $now) {
        $dateDepot = $doc->date_soumission ?? $doc->created_at ?? null;
        if (is_string($dateDepot) && $dateDepot !== '') {
            $dateDepot = \Carbon\Carbon::parse($dateDepot);
        }

        $limite24h = $dateDepot ? $dateDepot->copy()->addHours(24) : null;
        $dansFenetre24h = $limite24h ? $now->lte($limite24h) : false;

        $estOrigineCollab = strtolower(trim((string) ($doc->typeDocument?->origine ?? ''))) === 'collaborateur';
        // $estVerrouille = in_array(strtoupper((string) ($doc->statut ?? '')), ['VALIDE', 'VERROUILLE'], true);

        $doc->setAttribute(
            'peut_modifier_collaborateur',
            $estProprietaire && $estOrigineCollab && $dansFenetre24h
        );
        $doc->setAttribute('modifier_jusqu_au', $limite24h?->toIso8601String());

        return $doc;
    })->groupBy('id_type_document');

    $completude = $this->calculerCompletude($personnel);

    $categoriesFiltrees = $estRh
        ? $toutesCategories->filter(fn ($cat) => $cat->typesDocument->isNotEmpty())->values()
        : $toutesCategories
            ->map(function ($cat) use ($documentsExistants) {
                $catClone = clone $cat;
                $catClone->setRelation(
                    'typesDocument',
                    $cat->typesDocument
                        ->filter(function ($typeDoc) use ($documentsExistants) {
                            $origine = strtolower(trim((string) $typeDoc->origine));
                            if ($origine === 'collaborateur') {
                                return true;
                            }
                            if ($origine === 'entreprise') {
                                return $documentsExistants->has($typeDoc->id)
                                    && $documentsExistants->get($typeDoc->id)->isNotEmpty();
                            }
                            return false;
                        })
                        ->values()
                );
                return $catClone;
            })
            ->filter(fn ($cat) => $cat->typesDocument->isNotEmpty())
            ->values();

    return Inertia::render('Collaborateurs/DossierDocuments', [
        'personnel' => $personnel,
        'categories' => $categoriesFiltrees,
        'documentsExistants' => $documentsExistants,
        'completude' => $completude,
        'permissions' => [
            'peutUploaderNouveauxCollaborateur' => $estProprietaire,
            'peutModifierExistantsCollaborateur' => $estProprietaire,
            'peutModifierExistantsRh' => false,
            'peutGenererEntreprise' => $estRh,
            'peutLireEtApprouver' => $estProprietaire,
            'estRh' => $estRh,
            'estProprietaire' => $estProprietaire,
        ],
    ]);
}

public function modifierDocumentCollaborateur(Request $request, $idPersonnel, $idDocument)
{
    $idPersonnel = (int) $idPersonnel;
    $user = auth()->user();

    if ((int) ($user->id_personnel ?? 0) !== $idPersonnel) {
        abort(403, 'Seul le collaborateur propriétaire peut modifier ses propres documents.');
    }

    $request->validate([
        'fichier' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120',
        'observation' => 'nullable|string|max:500',
    ]);

    $personnel = Personnel::findOrFail($idPersonnel);
    $doc = DocumentCollaborateur::with('typeDocument')
        ->where('id_personnel', $personnel->id)
        ->findOrFail((int) $idDocument);

    if (strtolower(trim((string) ($doc->typeDocument?->origine ?? ''))) !== 'collaborateur') {
        return back()->with('error', 'Cette action est réservée aux documents importés par le collaborateur.');
    }

    $estVerrouille = in_array(strtoupper((string) ($doc->statut ?? '')), ['VALIDE', 'VERROUILLE'], true);
    if ($estVerrouille) {
        return back()->with('error', 'Ce document est verrouillé et ne peut plus être modifié.');
    }

    $dateDepot = $doc->date_soumission ?? $doc->created_at ?? null;
    if (!$dateDepot) {
        return back()->with('error', 'Délai de modification expiré pour ce document.');
    }

    if (is_string($dateDepot)) {
        $dateDepot = \Carbon\Carbon::parse($dateDepot);
    }

    if (now()->gt($dateDepot->copy()->addHours(24))) {
        return back()->with('error', 'Le délai de 24 heures après téléversement est dépassé.');
    }

    DB::transaction(function () use ($request, $personnel, $doc) {
        if ($doc->chemin_fichier && Storage::disk('public')->exists($doc->chemin_fichier)) {
            Storage::disk('public')->delete($doc->chemin_fichier);
        }

        $nouveauChemin = $request->file('fichier')->store("dossiers_collaborateurs/{$personnel->id}", 'public');

        $doc->update([
            'chemin_fichier' => $nouveauChemin,
            'observation' => $request->has('observation')
                ? $request->input('observation')
                : $doc->observation,
        ]);
    });

    return back()->with('success', 'Votre document a bien été mis à jour.');
}

    /**
     * Collaborateur : marque le document comme lu
     */
    public function marquerLu($idPersonnel, $idDocument)
{
    $document = DocumentCollaborateur::where('id', (int) $idDocument)
        ->where('id_personnel', (int) $idPersonnel)
        ->firstOrFail();

    try {
        $this->circuitService->marquerCommeLu($document, (int) $idPersonnel);
        return back()->with('success', 'Document marqué comme lu.');
    } catch (RuntimeException $e) {
        return back()->with('error', $e->getMessage());
    }
}

public function approuver(Request $request, $idPersonnel, $idDocument)
{
    $validated = $request->validate([
        'variables' => ['nullable', 'array'],
        'variables.*' => ['nullable', 'string', 'max:2000'],
    ]);

    $collaborateur = Personnel::findOrFail((int) $idPersonnel);
    $document = DocumentCollaborateur::with('typeDocument.modeleEntreprise')
        ->where('id', (int) $idDocument)
        ->where('id_personnel', (int) $idPersonnel)
        ->firstOrFail();

    $modele = $document->typeDocument?->modeleEntreprise;
    if (!$modele || !Storage::disk('local')->exists($modele->chemin_fichier)) {
        return back()->with('error', 'Modèle .docx introuvable pour régénérer le document.');
    }

    if (!$document->chemin_fichier) {
        return back()->with('error', 'Fichier cible du document introuvable.');
    }

    try {
        $this->circuitService->lireEtApprouverParCollaborateur(
            $document,
            $collaborateur,
            $validated['variables'] ?? [],
            Storage::disk('local')->path($modele->chemin_fichier),
            Storage::disk('public')->path($document->chemin_fichier)
        );

        return back()->with('success', 'Document lu, renseigné et approuvé avec succès.');
    } catch (RuntimeException $e) {
        return back()->with('error', $e->getMessage());
    }
}

    /**
     * RH : transmet le document lu et approuvé à la Direction
     */
    public function transmettreDirection($idPersonnel, $idDocument)
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Action réservée aux responsables RH.');
        }

        $document = DocumentCollaborateur::where('id', (int) $idDocument)
            ->where('id_personnel', (int) $idPersonnel)
            ->firstOrFail();

        try {
            $this->circuitService->transmettreADirection($document);
            return back()->with('success', 'Document transmis à la Direction pour signature.');
        } catch (RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    /**
     * Collaborateur : ajoute UNIQUEMENT les documents 'collaborateur' non encore enregistrés
     */
    public function store(Request $request, $idPersonnel)
    {
        $idPersonnel = (int) $idPersonnel;
        $user = auth()->user();

        if ((int) ($user->id_personnel ?? 0) !== $idPersonnel) {
            abort(403, 'Action réservée au collaborateur propriétaire pour ses propres documents.');
        }

        $personnel = Personnel::with('documents')->findOrFail($idPersonnel);

        $request->validate([
            'fichiers' => 'nullable|array',
            'fichiers.*' => 'nullable|array',
            'fichiers.*.*' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:5120',
            'observations.*' => 'nullable|string|max:500',
        ]);

        $nbInseres = 0;
        $nbIgnoresDejaExistants = 0;

        DB::transaction(function () use ($request, $personnel, &$nbInseres, &$nbIgnoresDejaExistants) {
            $fichiersParType = $request->file('fichiers', []);
            if (!is_array($fichiersParType)) {
                return;
            }

            foreach ($fichiersParType as $idTypeDocument => $files) {
                $listeFichiers = array_values(array_filter(is_array($files) ? $files : [$files]));
                if (empty($listeFichiers)) {
                    continue;
                }

                $typeDoc = TypeDocument::find((int) $idTypeDocument);
                if (!$typeDoc || strtolower(trim((string) $typeDoc->origine)) !== 'collaborateur') {
                    continue;
                }

                $maxFiles = max(1, (int) ($typeDoc->nombre_requis ?? 1));
                $docsDejaEnregistres = DocumentCollaborateur::where('id_personnel', $personnel->id)
                    ->where('id_type_document', $typeDoc->id)
                    ->count();

                $placesRestantes = max(0, $maxFiles - $docsDejaEnregistres);
                if ($placesRestantes === 0) {
                    $nbIgnoresDejaExistants += count($listeFichiers);
                    continue;
                }

                if (count($listeFichiers) > $placesRestantes) {
                    $nbIgnoresDejaExistants += count($listeFichiers) - $placesRestantes;
                }

                $filesToStore = array_slice($listeFichiers, 0, $placesRestantes);
                $obs = $request->input("observations.{$idTypeDocument}");

                foreach ($filesToStore as $file) {
                    $chemin = $file->store("dossiers_collaborateurs/{$personnel->id}", 'public');

                    DocumentCollaborateur::create([
                        'id_personnel' => $personnel->id,
                        'id_type_document' => $typeDoc->id,
                        'chemin_fichier' => $chemin,
                        'date_soumission' => now(),
                        'observation' => $obs,
                    ]);

                    $nbInseres++;
                }
            }
        });

        if ($nbInseres === 0 && $nbIgnoresDejaExistants > 0) {
            return back()->with(
                'error',
                'Les documents déjà enregistrés ne peuvent plus être modifiés par le collaborateur.'
            );
        }

        if ($nbInseres === 0) {
            return back()->with('error', 'Aucun nouveau fichier n\'a été enregistré.');
        }

        return back()->with('success', "{$nbInseres} nouveau(x) document(s) enregistré(s) avec succès.");
    }

    /**
     * RH : Télécharge toutes les pièces du collaborateur dans une archive contenant dossier_{nomCollaborateur}/
     */
    public function telechargerDossier($idPersonnel): BinaryFileResponse
    {
        $idPersonnel = (int) $idPersonnel;
        $user = auth()->user();

        if (!$this->estRh($user)) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $personnel = Personnel::with('documents.typeDocument')->findOrFail($idPersonnel);

        if ($personnel->documents->isEmpty()) {
            abort(404, 'Aucun document enregistré pour ce collaborateur.');
        }

        $nomSlug = str()->slug(trim(($personnel->nom ?? '') . '_' . ($personnel->prenom ?? ''))) ?: 'collaborateur_' . $personnel->id;
        $nomDossierArchive = 'dossier_' . $nomSlug;

        $tempDir = storage_path('app/temp_archives');
        if (!is_dir($tempDir)) {
            mkdir($tempDir, 0755, true);
        }

        $zipPath = $tempDir . '/' . $nomDossierArchive . '_' . time() . '.zip';

        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Impossible de créer l\'archive du dossier.');
        }

        $zip->addEmptyDir($nomDossierArchive);

        $compteurParType = [];

        foreach ($personnel->documents as $doc) {
            if (!$doc->chemin_fichier || !Storage::disk('public')->exists($doc->chemin_fichier)) {
                continue;
            }

            $contenuFichier = Storage::disk('public')->get($doc->chemin_fichier);
            $extension = pathinfo($doc->chemin_fichier, PATHINFO_EXTENSION);
            $extensionSuffix = $extension ? '.' . strtolower($extension) : '';

            $libelleType = $doc->typeDocument?->libelle ?? 'document';
            $baseNom = str()->slug($libelleType) ?: 'piece';

            $compteurParType[$baseNom] = ($compteurParType[$baseNom] ?? 0) + 1;
            $suffixeNumero = $compteurParType[$baseNom] > 1 ? '_' . $compteurParType[$baseNom] : '';

            $cheminDansZip = "{$nomDossierArchive}/{$baseNom}{$suffixeNumero}{$extensionSuffix}";
            $zip->addFromString($cheminDansZip, $contenuFichier);
        }

        $zip->close();

        return response()
            ->download($zipPath, $nomDossierArchive . '.zip')
            ->deleteFileAfterSend(true);
    }

    /**
     * RH : Génère un document d'origine entreprise et initialise ses variables depuis le JSON
     */
    public function genererDocumentEntreprise(Request $request, $idPersonnel, $idTypeDocument)
    {
        $user = auth()->user();

        if (!$this->estRh($user)) {
            abort(403, 'Seuls les RH peuvent générer les documents de l\'entreprise.');
        }

        $personnel = Personnel::with(['posteActuel', 'departement'])->findOrFail((int) $idPersonnel);
        $typeDoc = TypeDocument::with('modeleEntreprise')->findOrFail((int) $idTypeDocument);

        if (strtolower(trim((string) $typeDoc->origine)) !== 'entreprise') {
            return back()->with('error', 'Ce type de document n\'est pas un document d\'origine entreprise.');
        }

        $modele = $typeDoc->modeleEntreprise;
        if (!$modele || !Storage::disk('local')->exists($modele->chemin_fichier)) {
            return back()->with(
                'error',
                "Aucun modèle `.docx` n'est configuré pour « {$typeDoc->libelle} ». Veuillez d'abord importer le modèle dans la gestion des modèles."
            );
        }

        $codeTypeDoc = strtoupper(trim((string) ($typeDoc->code ?? str()->snake($typeDoc->libelle))));
        $valeursRh = $request->input('variables', []);

        try {
            DB::transaction(function () use ($personnel, $typeDoc, $modele, $codeTypeDoc, $valeursRh, $user) {
                $anciensDocs = DocumentCollaborateur::where('id_personnel', $personnel->id)
                    ->where('id_type_document', $typeDoc->id)
                    ->get();

                foreach ($anciensDocs as $ancien) {
                    if ($ancien->chemin_fichier && Storage::disk('public')->exists($ancien->chemin_fichier)) {
                        Storage::disk('public')->delete($ancien->chemin_fichier);
                    }
                    $ancien->delete();
                }

                $dossier = "dossiers_collaborateurs/{$personnel->id}";
                Storage::disk('public')->makeDirectory($dossier);

                $nomFichier = "{$dossier}/" . str()->slug($typeDoc->libelle) . '-' . now()->format('YmdHis') . '.docx';

                $doc = DocumentCollaborateur::create([
                    'id_personnel' => $personnel->id,
                    'id_type_document' => $typeDoc->id,
                    'chemin_fichier' => $nomFichier,
                    'date_soumission' => now(),
                    'observation' => 'Généré depuis modèle .docx (' . $modele->nom_fichier_original . ')',
                ]);

                $modeleCheminAbsolu = Storage::disk('local')->path($modele->chemin_fichier);
                $sortieCheminAbsolu = Storage::disk('public')->path($nomFichier);

                $this->circuitService->initialiserVariablesDepuisModele(
                    $doc,
                    $personnel,
                    $modeleCheminAbsolu,
                    $user->id_personnel ? (int) $user->id_personnel : null
                );

                $this->circuitService->regenererDocx(
                    $doc->fresh(),
                    $modeleCheminAbsolu,
                    $sortieCheminAbsolu
                );
            });
        } catch (RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Le document « {$typeDoc->libelle} » a été généré au format .docx.");
    }

    public function enregistrerSignatureDirection(Request $request)
{
    $request->validate([
        'signature' => ['required', 'image', 'mimes:png,jpg,jpeg', 'max:2048'],
    ]);

    $idPersonnel = (int) (auth()->user()->id_personnel ?? 0);
    abort_if($idPersonnel <= 0, 403, 'Profil personnel introuvable.');

    $personnel = Personnel::findOrFail($idPersonnel);

    if ($personnel->signature && Storage::disk('local')->exists($personnel->signature)) {
        Storage::disk('local')->delete($personnel->signature);
    }

    $path = $request->file('signature')->store('signatures', 'local');
    $personnel->update(['signature' => $path]);

    return back()->with('success', 'Signature Direction enregistrée.');
}

public function signerDirection($idPersonnel, $idDocument)
{
    $user = auth()->user();
    $roleCode = strtoupper(trim((string) ($user?->role?->code ?? $user?->role?->libelle ?? '')));
    abort_unless(in_array($roleCode, ['DIRECTION', 'DG', 'ADMIN'], true), 403, 'Action réservée à la Direction.');

    $signataire = Personnel::findOrFail((int) ($user->id_personnel ?? 0));
    $document = DocumentCollaborateur::where('id', (int) $idDocument)
        ->where('id_personnel', (int) $idPersonnel)
        ->firstOrFail();

    try {
        DB::transaction(function () use ($document, $signataire, $idPersonnel) {
            $document->loadMissing('typeDocument.modeleEntreprise');
            $modele = $document->typeDocument?->modeleEntreprise;
            if (!$modele || !Storage::disk('local')->exists($modele->chemin_fichier)) {
                throw new RuntimeException('Modèle .docx introuvable pour la signature.');
            }

            $baseNom = pathinfo((string) $document->chemin_fichier, PATHINFO_FILENAME) ?: ('document_' . $document->id);
            $ext = pathinfo((string) $document->chemin_fichier, PATHINFO_EXTENSION) ?: 'docx';
            $cheminSigne = "dossiers_collaborateurs/{$idPersonnel}/{$baseNom}-signe.{$ext}";

            $this->circuitService->signerParDirection($document, $signataire, $cheminSigne);

            $this->circuitService->regenererDocx(
                $document->fresh(),
                Storage::disk('local')->path($modele->chemin_fichier),
                Storage::disk('public')->path($cheminSigne)
            );
        });

        return back()->with('success', 'Document signé avec succès.');
    } catch (RuntimeException $e) {
        return back()->with('error', $e->getMessage());
    }
}

    public function telechargerSigne($idPersonnel, $idDocument)
    {
        $idPersonnel = (int) $idPersonnel;
        $user = auth()->user();

        abort_if((int) ($user->id_personnel ?? 0) !== $idPersonnel && !$this->estRh($user), 403, 'Accès refusé.');

        $document = DocumentCollaborateur::with('typeDocument')
            ->where('id', (int) $idDocument)
            ->where('id_personnel', $idPersonnel)
            ->firstOrFail();

        $estEntreprise = strtolower(trim((string) ($document->typeDocument?->origine ?? ''))) === 'entreprise';
        abort_if(!$estEntreprise || $document->statut_circuit !== 'SIGNE_DIRECTION', 403, 'Ce document n’est pas encore signé par la Direction.');

        $cheminFichier = $document->fichier_signe ?: $document->chemin_fichier;
        abort_if(!$cheminFichier || !Storage::disk('public')->exists($cheminFichier), 404, 'Fichier signé introuvable.');

        return Storage::disk('public')->download($cheminFichier);
    }
    public function indexDirection(Request $request)
{
    $user = auth()->user();
    $roleCode = strtoupper(trim((string) ($user?->role?->code ?? $user?->role?->libelle ?? '')));
    abort_unless(in_array($roleCode, ['DIRECTION', 'DG', 'ADMIN'], true), 403, 'Accès réservé à la Direction.');

    $signataire = Personnel::with(['posteActuel', 'departement'])
        ->find((int) ($user->id_personnel ?? 0));

    $filtreStatut = $request->input('statut', 'TRANSMIS_DIRECTION'); // 'TRANSMIS_DIRECTION' | 'SIGNE_DIRECTION' | 'TOUS'
    $recherche = trim((string) $request->input('search', ''));

    $query = DocumentCollaborateur::with([
        'personnel.posteActuel',
        'personnel.departement',
        'typeDocument',
        'variables',
    ])
        ->whereHas('typeDocument', fn ($q) => $q->whereRaw("LOWER(TRIM(origine)) = 'entreprise'"))
        ->whereIn('statut_circuit', ['TRANSMIS_DIRECTION', 'SIGNE_DIRECTION'])
        ->orderByDesc('date_transmission_direction')
        ->orderByDesc('id');

    if ($filtreStatut !== 'TOUS') {
        $query->where('statut_circuit', $filtreStatut);
    }

    if ($recherche !== '') {
        $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $recherche) . '%';
        $query->where(function ($q) use ($like) {
            $q->whereHas('personnel', function ($p) use ($like) {
                $p->where('nom', 'ILIKE', $like)
                    ->orWhere('prenom', 'ILIKE', $like)
                    ->orWhere('matricule', 'ILIKE', $like);
            })->orWhereHas('typeDocument', function ($t) use ($like) {
                $t->where('libelle', 'ILIKE', $like);
            });
        });
    }

    $documents = $query->get()->map(function ($doc) {
        $p = $doc->personnel;
        return [
            'id' => $doc->id,
            'id_personnel' => $doc->id_personnel,
            'collaborateur' => trim(($p?->prenom ?? '') . ' ' . ($p?->nom ?? '')),
            'matricule' => $p?->matricule ?? '—',
            'departement' => $p?->departement?->libelle ?? '—',
            'poste' => $p?->posteActuel?->libelle ?? '—',
            'type_document' => $doc->typeDocument?->libelle ?? 'Document',
            'statut_circuit' => $doc->statut_circuit,
            'date_lecture' => $doc->date_lecture,
            'date_approbation' => $doc->date_approbation,
            'date_transmission_direction' => $doc->date_transmission_direction
                ? \Illuminate\Support\Carbon::parse($doc->date_transmission_direction)->format('d/m/Y H:i')
                : null,
            'date_signature_direction' => $doc->date_signature_direction
                ? \Illuminate\Support\Carbon::parse($doc->date_signature_direction)->format('d/m/Y H:i')
                : null,
            'fichier_url' => $doc->chemin_fichier ? "/storage/{$doc->chemin_fichier}" : null,
            'variables' => $doc->variables->map(fn ($v) => [
                'cle' => $v->cle,
                'libelle' => $v->libelle,
                'valeur' => $v->valeur,
            ])->values(),
        ];
    });

    return Inertia::render('Direction/SignatureDocuments', [
        'documents' => $documents,
        'signataire' => $signataire ? [
            'id' => $signataire->id,
            'nom_complet' => trim(($signataire->prenom ?? '') . ' ' . ($signataire->nom ?? '')),
            'poste' => $signataire->posteActuel?->libelle ?? 'Direction',
            'a_signature' => !empty($signataire->signature),
            'signature_path' => $signataire->signature,
        ] : null,
        'filters' => [
            'statut' => $filtreStatut,
            'search' => $recherche,
        ],
    ]);
}
public function verifierBalisesModele(string $cheminModeleAbsolu, string $cleJsonDocument): array
{
    $config = $this->getConfiguration();
    $variablesJson = collect($config['documents'][$cleJsonDocument]['variables'] ?? [])
        ->pluck('cle')
        ->map(fn ($c) => str_replace('.', '_', (string) $c))
        ->all();

    $templateProcessor = new TemplateProcessor($cheminModeleAbsolu);
    $balisesDocx = $templateProcessor->getVariables(); // ex: ['nom_complet', 'date_approbation']

    return [
        'balises_docx' => $balisesDocx,
        'balises_inconnues_dans_json' => array_values(array_diff($balisesDocx, $variablesJson)),
    ];
}
public function afficherFormulaireDocument($idPersonnel, $idDocument)
{
    $idPersonnel = (int) $idPersonnel;
    $user = auth()->user();

    $this->autoriserConsultation($user, $idPersonnel);

    $personnel = Personnel::with(['posteActuel', 'departement'])->findOrFail($idPersonnel);
    $document = DocumentCollaborateur::with(['typeDocument', 'variables'])
        ->where('id', (int) $idDocument)
        ->where('id_personnel', $idPersonnel)
        ->firstOrFail();

    // Sécurité : n'exposer au formulaire que les variables non système et destinées au collaborateur
    $variablesFormulaire = $document->variables
        ->filter(function ($var) {
            $cle = (string) ($var->cle ?? '');
            $source = strtolower(trim((string) ($var->source ?? 'collaborateur')));
            $etape = strtolower(trim((string) ($var->etape ?? 'approbation_collaborateur')));

            return $cle !== ''
                && !$this->circuitService->estVariableSysteme($cle)
                && $source === 'collaborateur'
                && $etape !== 'signature_direction';
        })
        ->values();

    $documentPayload = $document->toArray();
    $documentPayload['variables'] = $variablesFormulaire;

    $apercuTexte = '';
    if ($document->chemin_fichier) {
        $cheminAbsolu = Storage::disk('public')->exists($document->chemin_fichier)
            ? Storage::disk('public')->path($document->chemin_fichier)
            : (Storage::disk('local')->exists($document->chemin_fichier)
                ? Storage::disk('local')->path($document->chemin_fichier)
                : '');

        if ($cheminAbsolu !== '') {
            $apercuTexte = $this->circuitService->extraireTexteApercuDocx($cheminAbsolu);
        }
    }

    return Inertia::render('Collaborateurs/FormulaireDocument', [
        'personnel' => $personnel,
        'document' => $documentPayload,
        'apercuTexte' => $apercuTexte,
    ]);
}
/**
     * RH : Vue centralisée des documents entreprise approuvés à transmettre à la Direction
     */
    public function indexTransmissionsRh(Request $request)
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Accès réservé aux responsables RH.');
        }

        $filtreStatut = $request->input('statut', 'APPROUVE_COLLABORATEUR'); // 'APPROUVE_COLLABORATEUR' | 'TRANSMIS_DIRECTION' | 'SIGNE_DIRECTION' | 'TOUS'
        $recherche = trim((string) $request->input('search', ''));

        $query = DocumentCollaborateur::with([
            'personnel.posteActuel',
            'personnel.departement',
            'typeDocument',
            'variables',
        ])
            ->whereHas('typeDocument', fn ($q) => $q->whereRaw("LOWER(TRIM(origine)) = 'entreprise'"))
            ->whereIn('statut_circuit', [
                'GENERE',
                'APPROUVE_COLLABORATEUR',
                'TRANSMIS_DIRECTION',
                'SIGNE_DIRECTION',
            ])
            ->orderByDesc('date_approbation')
            ->orderByDesc('id');

        if ($filtreStatut !== 'TOUS') {
            $query->where('statut_circuit', $filtreStatut);
        }

        if ($recherche !== '') {
            $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $recherche) . '%';
            $query->where(function ($q) use ($like) {
                $q->whereHas('personnel', function ($p) use ($like) {
                    $p->where('nom', 'ILIKE', $like)
                        ->orWhere('prenom', 'ILIKE', $like)
                        ->orWhere('matricule', 'ILIKE', $like);
                })->orWhereHas('typeDocument', function ($t) use ($like) {
                    $t->where('libelle', 'ILIKE', $like);
                });
            });
        }

        $documents = $query->get()->map(function ($doc) {
            $p = $doc->personnel;
            return [
                'id' => $doc->id,
                'id_personnel' => $doc->id_personnel,
                'collaborateur' => trim(($p?->prenom ?? '') . ' ' . ($p?->nom ?? '')),
                'matricule' => $p?->matricule ?? '—',
                'departement' => $p?->departement?->libelle ?? '—',
                'poste' => $p?->posteActuel?->libelle ?? '—',
                'type_document' => $doc->typeDocument?->libelle ?? 'Document',
                'statut_circuit' => $doc->statut_circuit,
                'date_lecture' => $doc->date_lecture,
                'date_approbation' => $doc->date_approbation,
                'date_transmission_direction' => $doc->date_transmission_direction,
                'date_signature_direction' => $doc->date_signature_direction,
                'variables' => $doc->variables->map(fn ($v) => [
                    'cle' => $v->cle,
                    'libelle' => $v->libelle,
                    'valeur' => $v->valeur,
                ])->values(),
            ];
        });

        $compteurs = [
            'a_transmettre' => DocumentCollaborateur::whereHas('typeDocument', fn ($q) => $q->whereRaw("LOWER(TRIM(origine)) = 'entreprise'"))
                ->where('statut_circuit', 'APPROUVE_COLLABORATEUR')
                ->count(),
            'transmis' => DocumentCollaborateur::whereHas('typeDocument', fn ($q) => $q->whereRaw("LOWER(TRIM(origine)) = 'entreprise'"))
                ->where('statut_circuit', 'TRANSMIS_DIRECTION')
                ->count(),
            'signes' => DocumentCollaborateur::whereHas('typeDocument', fn ($q) => $q->whereRaw("LOWER(TRIM(origine)) = 'entreprise'"))
                ->where('statut_circuit', 'SIGNE_DIRECTION')
                ->count(),
        ];

        return Inertia::render('Collaborateurs/TransmissionsDirection', [
            'documents' => $documents,
            'compteurs' => $compteurs,
            'filters' => [
                'statut' => $filtreStatut,
                'search' => $recherche,
            ],
        ]);
    }
}
