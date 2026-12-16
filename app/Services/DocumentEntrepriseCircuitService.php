<?php

namespace App\Services;

use App\Models\DocumentCollaborateur;
use App\Models\DocumentVariable;
use App\Models\Personnel;
use App\Models\TypeDocument;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpWord\TemplateProcessor;
use RuntimeException;

class DocumentEntrepriseCircuitService
{
    /**
     * Variables remplies automatiquement par le système (ne nécessitent pas de saisie manuelle).
     */
    private const VARIABLES_SYSTEME = [
        'nom',
        'prenom',
        'nom_complet',
        'matricule',
        'poste',
        'departement',
        'date_entree',
        'date_generation',
        'date_lecture',
        'date_approbation',
        'signataire_direction',
        'date_signature',
        'signature_direction',
        'signature_image',
    ];

    public function estVariableSysteme(string $cle): bool
    {
        $norm = strtolower(trim(str_replace('.', '_', $cle)));
        return in_array($norm, self::VARIABLES_SYSTEME, true);
    }

    /**
     * Étape 2 (Génération RH) : initialise les variables du document depuis le modèle .docx.
     */
    public function initialiserVariablesDepuisModele(
        DocumentCollaborateur $document,
        Personnel $collaborateur,
        string $cheminModeleAbsolu,
        ?int $auteurId = null
    ): void {
        $processor = new TemplateProcessor($cheminModeleAbsolu);
        $balises = array_values(array_unique(array_filter(
            $processor->getVariables(),
            fn ($v) => is_string($v) && trim($v) !== ''
        )));

        $now = Carbon::now();
        $valeursSysteme = $this->construireValeursSysteme($document, $collaborateur, $now);

        DB::transaction(function () use ($document, $balises, $valeursSysteme, $auteurId, $now) {
            DocumentVariable::where('id_document', $document->id)->delete();

            foreach ($balises as $balise) {
                $cle = preg_replace('/[^a-zA-Z0-9_]+/', '_', trim(str_replace('.', '_', $balise)));
                $cle = trim($cle, '_');
                if ($cle === '' || is_numeric($cle)) {
                    continue;
                }
                $libelle = trim(str()->headline(str_replace('_', ' ', $cle))) ?: $cle;
                $estSysteme = $this->estVariableSysteme($cle);

                DocumentVariable::create([
                    'id_document' => $document->id,
                    'cle' => $cle,
                    'libelle' => $libelle,
                    'type' => str_contains($cle, 'date') ? 'date' : 'text',
                    'etape' => $estSysteme ? 'generation_rh' : 'approbation_collaborateur',
                    'source' => $estSysteme ? 'system' : 'collaborateur',
                    'valeur' => $estSysteme ? ($valeursSysteme[$cle] ?? '') : null,
                    'rempli_par' => $estSysteme ? $auteurId : null,
                    'rempli_le' => $estSysteme ? $now : null,
                ]);
            }

            $document->update([
                'statut_circuit' => 'GENERE',
                'date_lecture' => null,
                'date_approbation' => null,
                'date_transmission_direction' => null,
                'date_signature_direction' => null,
                'id_signataire_direction' => null,
                'fichier_signe' => null,
            ]);
        });
    }

    /**
     * Étape 3 (Action unique "Lire et approuver" du collaborateur) :
     * enregistre les champs remplis, renseigne date_lecture + date_approbation,
     * et régénère le .docx sur place.
     */
    public function lireEtApprouverParCollaborateur(
        DocumentCollaborateur $document,
        Personnel $collaborateur,
        array $valeursSaisies,
        string $cheminModeleAbsolu,
        string $cheminSortieAbsolu
    ): void {
        $document->loadMissing('typeDocument');
        $origine = strtolower(trim((string) ($document->typeDocument?->origine ?? '')));

        if ($origine !== 'entreprise' || (int) $document->id_personnel !== (int) $collaborateur->id) {
            throw new RuntimeException('Accès non autorisé à ce document.');
        }

        $now = Carbon::now();

        DB::transaction(function () use ($document, $collaborateur, $valeursSaisies, $now) {
            $variables = DocumentVariable::where('id_document', $document->id)->get();

            foreach ($variables as $var) {
                $cle = $var->cle;

                if ($this->estVariableSysteme($cle)) {
                    $valAuto = match ($cle) {
                        'date_lecture' => ($document->date_lecture ?? $now)->format('d/m/Y H:i'),
                        'date_approbation' => $now->format('d/m/Y H:i'),
                        default => $var->valeur,
                    };

                    if ($valAuto !== null && $valAuto !== $var->valeur) {
                        $var->update([
                            'valeur' => (string) $valAuto,
                            'rempli_par' => $collaborateur->id,
                            'rempli_le' => $now,
                        ]);
                    }
                    continue;
                }
                if ($this->estVariableSysteme($cle) || $var->source !== 'collaborateur') {
                    // Ne jamais écraser une variable système, RH ou direction avec $valeursSaisies
                    continue;
                }

                if (array_key_exists($cle, $valeursSaisies)) {
                    $var->update([
                        'valeur' => $valeursSaisies[$cle] !== null ? trim((string) $valeursSaisies[$cle]) : null,
                        'rempli_par' => $collaborateur->id,
                        'rempli_le' => $now,
                    ]);
                }
            }

            $document->update([
                'date_lecture' => $document->date_lecture ?? $now,
                'date_approbation' => $now,
                'statut_circuit' => 'APPROUVE_COLLABORATEUR',
            ]);
        });

        $this->regenererDocx($document->fresh(), $cheminModeleAbsolu, $cheminSortieAbsolu);
    }

    /**
     * Régénère le fichier .docx en injectant toutes les variables enregistrées.
     */
    public function regenererDocx(
    DocumentCollaborateur $document,
    string $cheminModeleAbsolu,
    string $cheminSortieAbsolu
): void {
    $document->loadMissing([
        'personnel.posteActuel',
        'personnel.departement',
        'signataireDirection',
    ]);

    $valeursDb = DocumentVariable::where('id_document', $document->id)
        ->pluck('valeur', 'cle')
        ->all();

    $valeursSysteme = $this->construireValeursSysteme(
        $document,
        $document->personnel,
        Carbon::now()
    );

    $valeursFinales = [];
    foreach (array_merge($valeursSysteme, $valeursDb) as $cle => $val) {
        $cleNormalisee = str_replace('.', '_', (string) $cle);
        $valeursFinales[$cleNormalisee] = $val !== null ? (string) $val : '';
    }

    // Ne pas écraser les balises d'image de signature avec setValues() avant setImageValue()
    $valeursTexte = array_diff_key($valeursFinales, [
        'signature_image' => true,
        'signature_direction_image' => true,
        'signature_direction' => true,
    ]);

    $dossierSortie = dirname($cheminSortieAbsolu);
    if (!is_dir($dossierSortie)) {
        mkdir($dossierSortie, 0755, true);
    }

    $processor = new TemplateProcessor($cheminModeleAbsolu);
    $processor->setValues($valeursTexte);

    $signataire = $document->signataireDirection;

    \Illuminate\Support\Facades\Log::info('Test signature DOCX', [
        'doc_id' => $document->id,
        'statut' => $document->statut_circuit,
        'chemin_sortie' => $cheminSortieAbsolu,
        'signataire_trouve' => (bool) $signataire,
        'signature_path' => $signataire?->signature,
        'signature_existe' => $signataire?->signature
            ? Storage::disk('local')->exists($signataire->signature)
            : false,
    ]);

    if (
        $document->statut_circuit === 'SIGNE_DIRECTION'
        && $signataire
        && !empty($signataire->signature)
        && Storage::disk('local')->exists($signataire->signature)
    ) {
        try {
            $processor->setImageValue('signature_image', [
                'path' => Storage::disk('local')->path($signataire->signature),
                'width' => 140,
                'height' => 60,
                'ratio' => true,
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Échec insertion signature_image', [
                'document_id' => $document->id,
                'erreur' => $e->getMessage(),
            ]);
        }
    }

    $processor->saveAs($cheminSortieAbsolu);
}

    private function construireValeursSysteme(
        DocumentCollaborateur $document,
        ?Personnel $p,
        Carbon $now
    ): array {
        $p?->loadMissing(['posteActuel', 'departement']);
        $signataire = $document->signataireDirection;

        return [
            'nom' => $p?->nom ?? '',
            'prenom' => $p?->prenom ?? '',
            'nom_complet' => trim(($p?->prenom ?? '') . ' ' . ($p?->nom ?? '')),
            'matricule' => $p?->matricule ?? '',
            'poste' => $p?->posteActuel?->libelle ?? '',
            'departement' => $p?->departement?->libelle ?? '',
            'date_entree' => $p?->date_entree ? Carbon::parse($p->date_entree)->format('d/m/Y') : '',
            'date_generation' => $now->format('d/m/Y'),
            'date_lecture' => $document->date_lecture ? Carbon::parse($document->date_lecture)->format('d/m/Y H:i') : '',
            'date_approbation' => $document->date_approbation ? Carbon::parse($document->date_approbation)->format('d/m/Y H:i') : '',
            'signataire_direction' => $signataire ? trim(($signataire->prenom ?? '') . ' ' . ($signataire->nom ?? '')) : '',
            'date_signature' => $document->date_signature_direction ? Carbon::parse($document->date_signature_direction)->format('d/m/Y H:i') : '',
        ];
    }

    public function extraireTexteApercuDocx(string $cheminAbsolu): string
    {
        if (!is_file($cheminAbsolu)) {
            return '';
        }

        $zip = new \ZipArchive();
        if ($zip->open($cheminAbsolu) !== true) {
            return '';
        }

        $xmlContent = $zip->getFromName('word/document.xml');
        $zip->close();

        if ($xmlContent === false) {
            return '';
        }

        // Remplace les fins de paragraphe Word par des retours à la ligne
        $xmlWithBreaks = preg_replace('/<\/w:p>/', "\n", $xmlContent);
        $texte = strip_tags((string) $xmlWithBreaks);
        $texte = html_entity_decode($texte, ENT_QUOTES | ENT_XML1, 'UTF-8');

        // Nettoie les espaces multiples et lignes vides excessives
        $lignes = array_map(
            fn ($ligne) => preg_replace('/[ \t]+/', ' ', trim($ligne)),
            explode("\n", $texte)
        );
        $lignes = array_values(array_filter($lignes, fn ($ligne) => $ligne !== ''));

        return implode("\n\n", $lignes);
    }

    /**
     * Étape 4 (RH) : vérifie l'approbation collaborateur et transmet le document à la Direction.
     */
    public function transmettreADirection(DocumentCollaborateur $document): void
    {
        $document->loadMissing('typeDocument');
        $origine = strtolower(trim((string) ($document->typeDocument?->origine ?? '')));

        if ($origine !== 'entreprise') {
            throw new RuntimeException('Seuls les documents d’origine entreprise suivent ce circuit.');
        }

        if (!$document->date_lecture || !$document->date_approbation) {
            throw new RuntimeException('Le document doit d’abord être lu et approuvé par le collaborateur.');
        }

        if ($document->statut_circuit === 'SIGNE_DIRECTION') {
            throw new RuntimeException('Ce document est déjà signé par la Direction.');
        }

        $document->update([
            'date_transmission_direction' => Carbon::now(),
            'statut_circuit' => 'TRANSMIS_DIRECTION',
        ]);
    }

    /**
     * Étape 5 (Direction) : enregistre la signature officielle et prépare les variables de signature.
     */
    public function signerParDirection(
        DocumentCollaborateur $document,
        Personnel $signataire,
        string $cheminSigneRelatif
    ): void {
        $document->loadMissing('typeDocument');
        $origine = strtolower(trim((string) ($document->typeDocument?->origine ?? '')));

        if ($origine !== 'entreprise') {
            throw new RuntimeException('Seuls les documents d’origine entreprise peuvent être signés ici.');
        }

        if ($document->statut_circuit !== 'TRANSMIS_DIRECTION') {
            throw new RuntimeException('Le document doit être transmis par les RH avant signature.');
        }

        if (empty($signataire->signature) || !Storage::disk('local')->exists($signataire->signature)) {
            throw new RuntimeException('Veuillez d’abord enregistrer votre image de signature avant de signer.');
        }

        $now = Carbon::now();
        $nomSignataire = trim(($signataire->prenom ?? '') . ' ' . ($signataire->nom ?? ''));

        DB::transaction(function () use ($document, $signataire, $nomSignataire, $cheminSigneRelatif, $now) {
            $variablesSignature = [
                'signataire_direction' => $nomSignataire,
                'date_signature' => $now->format('d/m/Y H:i'),
            ];

            foreach ($variablesSignature as $cle => $valeur) {
                $var = DocumentVariable::where('id_document', $document->id)
                    ->where('cle', $cle)
                    ->first();

                if ($var) {
                    $var->update([
                        'valeur' => $valeur,
                        'rempli_par' => $signataire->id,
                        'rempli_le' => $now,
                    ]);
                }
            }

            $document->update([
                'date_signature_direction' => $now,
                'id_signataire_direction' => $signataire->id,
                'fichier_signe' => $cheminSigneRelatif,
                'statut_circuit' => 'SIGNE_DIRECTION',
            ]);
        });
    }
}