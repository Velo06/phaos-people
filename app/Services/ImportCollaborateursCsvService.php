<?php

namespace App\Services;

use App\Models\Personnel;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ImportCollaborateursCsvService
{
    public function __construct(
        private readonly ParametresCongesService $parametresConges
    ) {
    }

    /**
     * @return array{crees: int, erreurs: array<int, array{ligne: int, message: string}>}
     */
    public function importer(UploadedFile $fichier): array
{
    $handle = fopen($fichier->getRealPath(), 'r');
    if ($handle === false) {
        throw new \RuntimeException('Impossible de lire le fichier CSV.');
    }

    $premiereLigne = fgets($handle);
    if ($premiereLigne === false) {
        fclose($handle);
        throw new \InvalidArgumentException('Le fichier CSV est vide.');
    }

    $premiereLigne = $this->supprimerBom($premiereLigne);
    $delimiteur = substr_count($premiereLigne, ';') >= substr_count($premiereLigne, ',') ? ';' : ',';
    $entetes = array_map(function ($col) {
        $norm = $this->normaliserCleOuValeur((string) $col);
        return preg_replace('/\s+/u', '_', $norm) ?? $norm;
    }, str_getcsv($premiereLigne, $delimiteur));

    $lignesAImporter = [];
    $numeroLigne = 1;

    while (($ligne = fgetcsv($handle, 0, $delimiteur)) !== false) {
        $numeroLigne++;

        if (count(array_filter($ligne, fn ($v) => trim((string) $v) !== '')) === 0) {
            continue;
        }

        $row = [];
        foreach ($entetes as $index => $cle) {
            $row[$cle] = isset($ligne[$index]) ? trim((string) $ligne[$index]) : null;
        }

        $lignesAImporter[] = [
            'numero' => $numeroLigne,
            'data' => $row,
        ];
    }

    fclose($handle);

    if (count($lignesAImporter) === 0) {
        throw new \InvalidArgumentException('Aucune ligne de données trouvée dans le fichier CSV.');
    }

    // Tout ou rien : la moindre erreur annule la totalité de l'import
    return DB::transaction(function () use ($lignesAImporter) {
        $crees = 0;
        $offsetMatricule = 0;

        foreach ($lignesAImporter as $item) {
            try {
                $this->traiterLigne($item['data'], $offsetMatricule);
                $crees++;
            } catch (\Throwable $e) {
                throw new \RuntimeException(
                    "Ligne {$item['numero']} : " . $e->getMessage(),
                    0,
                    $e
                );
            }
        }

        return [
            'crees' => $crees,
        ];
    });
}

    private function traiterLigne(array $row, int &$offsetMatricule = 0): void
{
    $nom = trim((string) ($row['nom'] ?? ''));
    $prenom = trim((string) ($row['prenom'] ?? ''));

    if ($nom === '' || $prenom === '') {
        throw new \InvalidArgumentException('Les champs nom et prénom sont obligatoires.');
    }

    if (empty($row['email_pro']) || !filter_var($row['email_pro'], FILTER_VALIDATE_EMAIL)) {
        throw new \InvalidArgumentException('L\'email professionnel est obligatoire et doit être valide.');
    }

    if (Personnel::where('email_pro', $row['email_pro'])->exists()) {
        throw new \InvalidArgumentException("L'email professionnel « {$row['email_pro']} » existe déjà.");
    }

    // 1. Génération automatique du matricule (ex. PH-2026-0001)
    $annee = date('Y');
    $maxId = (int) (Personnel::orderByDesc('id')->lockForUpdate()->value('id') ?? 0);
    $dernierId = $maxId + 1 + $offsetMatricule;
    $matriculeGenere = 'PH-' . $annee . '-' . str_pad($dernierId, 4, '0', STR_PAD_LEFT);
    $offsetMatricule++;

    // 2. Décoder les colonnes JSON multiples
    $contactsUrgence = $this->decoderJsonColonne($row['contact_urgence'] ?? null, 'contact_urgence');
    $diplomes = $this->decoderJsonColonne($row['diplome'] ?? null, 'diplome');
    $competences = $this->decoderJsonColonne($row['competence'] ?? null, 'competence');
    $langues = $this->decoderJsonColonne($row['langue'] ?? null, 'langue');
    $filiereCsv = trim((string) (
        $row['filiere']
        ?? $row['filiere_diplome']
        ?? ''
    ));

    // 3. Résoudre / créer les référentiels principaux
    $idSituation = $this->resoudreOuCreerReferentiel('situation_matrimoiniale', $row['situation_matrimoniale'] ?? null);
    $idDepartement = $this->resoudreOuCreerReferentiel('departement', $row['departement'] ?? null);
    if (!$idDepartement) {
        throw new \InvalidArgumentException('Le département est obligatoire.');
    }

    $idPoste = $this->resoudreOuCreerPoste($row['poste'] ?? null, $idDepartement);
    if (!$idPoste) {
        throw new \InvalidArgumentException('Le poste est obligatoire.');
    }

    $idTypeContrat = $this->resoudreOuCreerReferentiel('type_contrat', $row['type_contrat'] ?? null);
    if (!$idTypeContrat) {
        throw new \InvalidArgumentException('Le type de contrat est obligatoire.');
    }

    $idChef = null;
    $matriculeChefRaw = trim((string) (
        $row['chef_hierarchique']
        ?? $row['matricule_chef']
        ?? ''
    ));

    if ($matriculeChefRaw !== '') {
        $matriculeChef = mb_strtoupper($matriculeChefRaw, 'UTF-8');

        $chef = Personnel::whereRaw('UPPER(TRIM(matricule)) = ?', [$matriculeChef])->first();
        if (!$chef) {
            throw new \InvalidArgumentException(
                "Matricule du chef hiérarchique introuvable (ou inséré après le collaborateur) : « {$matriculeChefRaw} »."
            );
        }

        if (
            $chef->email_pro
            && mb_strtolower(trim((string) $chef->email_pro), 'UTF-8') === mb_strtolower(trim((string) $row['email_pro']), 'UTF-8')
        ) {
            throw new \InvalidArgumentException(
                "Un collaborateur ne peut pas être son propre chef hiérarchique (« {$matriculeChefRaw} »)."
            );
        }

        $idChef = (int) $chef->id;
    }

    $dateEntree = !empty($row['date_embauche'])
        ? Carbon::parse($row['date_embauche'])->toDateString()
        : now()->toDateString();
    $dateNaissance = !empty($row['date_naissance'])
        ? Carbon::parse($row['date_naissance'])->toDateString()
        : null;
    $faiteLe = !empty($row['fait_le'])
        ? Carbon::parse($row['fait_le'])->toDateString()
        : null;
    $dateFinContrat = !empty($row['date_fin_contrat'])
        ? Carbon::parse($row['date_fin_contrat'])->toDateString()
        : null;

    // 4. Insertion dans `personnel`
    $personnel = Personnel::create([
        'nom' => $nom,
        'prenom' => $prenom,
        'date_naissance' => $dateNaissance,
        'lieu_naissance' => $row['lieu_naissance'] ?: null,
        'sexe' => strtoupper(substr((string) ($row['sexe'] ?? 'M'), 0, 1)),
        'id_situation_matrimoiniale' => $idSituation,
        'nbr_pers_charge' => is_numeric($row['pers_en_charge'] ?? null) ? (int) $row['pers_en_charge'] : 0,
        'CIN' => $row['cin'] ?: null,
        'faite_le' => $faiteLe,
        'faite_a' => $row['fait_a'] ?: null,
        'adresse_principale' => $row['adresse_1'] ?: null,
        'adresse_secondaire' => $row['adresse_2'] ?: null,
        'email' => $row['email_perso'] ?: null,
        'email_pro' => trim($row['email_pro']),
        'contact' => $row['contact_perso'] ?: null,
        'contact_pro' => $row['contact_pro'] ?: null,
        'matricule' => $matriculeGenere,
        'id_departement' => $idDepartement,
        'id_poste_actuel' => $idPoste,
        'id_chef_hierarchique' => $idChef,
        'date_entree' => $dateEntree,
        'statut' => 'inactif',
    ]);

    // 5. Insertion dans `contact_urgence`
    foreach ($contactsUrgence as $cu) {
        $nomCu = trim((string) ($cu['nom'] ?? ''));
        $telCu = trim((string) ($cu['contact'] ?? $cu['telephone'] ?? ''));
        if ($nomCu !== '' && $telCu !== '') {
            DB::table('contact_urgence')->insert([
                'id_personnel' => $personnel->id,
                'nom' => $nomCu,
                'relation' => trim((string) ($cu['relation'] ?? '')) ?: null,
                'contact' => $telCu,
            ]);
        }
    }

    // 6. Insertion dans `historique_poste`
    DB::table('historique_poste')->insert([
        'id_personnel' => $personnel->id,
        'id_poste' => $idPoste,
        'date_debut' => $dateEntree,
        'date_fin' => null,
    ]);

    // 7. Insertion dans `historique_contrat`
    DB::table('historique_contrat')->insert([
        'id_personnel' => $personnel->id,
        'id_type_contrat' => $idTypeContrat,
        'date_debut' => $dateEntree,
        'duree_contrat' => $row['duree_contrat'] ?: null,
        'date_fin' => $dateFinContrat,
    ]);

    // 8. Initialisation dans `solde_conge` via ParametresCongesService
    $paramsConges = $this->parametresConges->lire();
    $anneeConge = (int) now()->year;
    $soldeInitialDefaut = (float) ($paramsConges['solde_initial'] ?? 0);

    DB::table('solde_conge')->updateOrInsert(
        [
            'id_personnel' => $personnel->id,
            'annee' => $anneeConge,
        ],
        [
            'solde_acquis' => isset($row['solde_acquis_initial']) && is_numeric($row['solde_acquis_initial'])
                ? (float) $row['solde_acquis_initial']
                : $soldeInitialDefaut,
            'solde_pris' => 0,
            'reliquat_precedent' => isset($row['reliquat_precedent']) && is_numeric($row['reliquat_precedent'])
                ? (float) $row['reliquat_precedent']
                : 0,
        ]
    );

    // 9. Génération du login + mot de passe temporaire + création `utilisateur`
    $baseLogin = Str::of($prenom . '.' . $nom)
        ->ascii()
        ->lower()
        ->replaceMatches('/[^a-z0-9.]+/', '.')
        ->trim('.')
        ->toString();

    if ($baseLogin === '') {
        $baseLogin = strtolower($matriculeGenere);
    }

    $loginGenere = $baseLogin;
    $compteur = 2;
    while (\App\Models\Utilisateur::where('login', $loginGenere)->exists()) {
        $loginGenere = $baseLogin . $compteur;
        $compteur++;
    }

    $mdpTemp = method_exists($this, 'genererMotDePasseInitial')
        ? $this->genererMotDePasseInitial()
        : Str::random(12);

    $idRole = $this->resoudreRoleSysteme($row['role_systeme'] ?? null);
    if (!$idRole) {
        throw new \InvalidArgumentException('Rôle système introuvable ou invalide.');
    }

    \App\Models\Utilisateur::create([
        'id_personnel' => $personnel->id,
        'id_role' => $idRole,
        'login' => $loginGenere,
        'mdp' => Hash::make($mdpTemp),
        'date_validation' => null,
    ]);

    // 10. Diplômes -> `diplome_collaborateur`
    foreach ($diplomes as $dip) {
        $libelleDiplome = trim((string) ($dip['diplome'] ?? ''));
        if ($libelleDiplome === '') {
            continue;
        }

        $idDiplome = $this->resoudreOuCreerReferentiel('diplome', $libelleDiplome);

        $libelleFiliere = trim((string) ($dip['filiere'] ?? ''));
        if ($libelleFiliere === '' && $filiereCsv !== '') {
            $libelleFiliere = $filiereCsv;
        }

        $idFiliere = null;
        if ($libelleFiliere !== '') {
            $idFiliere = $this->resoudreOuCreerFiliere($libelleFiliere);
        } elseif (!empty($dip['id_filiere'])) {
            $idFiliere = (int) $dip['id_filiere'];
        }

        \App\Models\DiplomeCollaborateur::create([
            'id_personnel' => $personnel->id,
            'id_diplome' => $idDiplome,
            'etablissement' => trim((string) ($dip['etablissement'] ?? '')),
            'id_filiere' => $idFiliere,
            'annee' => is_numeric($dip['annee'] ?? null) ? (int) $dip['annee'] : (int) date('Y'),
        ]);
    }

    // 11. Compétences -> `competence_collaborateur`
    foreach ($competences as $comp) {
        $libelleCompetence = trim((string) ($comp['competence'] ?? ''));
        if ($libelleCompetence === '') {
            continue;
        }
        $idCompetence = $this->resoudreOuCreerCompetence($libelleCompetence);

        \App\Models\CompetenceCollaborateur::create([
            'id_personnel' => $personnel->id,
            'id_competence' => $idCompetence,
            'niveau' => is_numeric($comp['niveau'] ?? null) ? (float) $comp['niveau'] : 3.0,
        ]);
    }

    // 12. Langues -> `langue_collaborateur`
    foreach ($langues as $lg) {
        $libelleLangue = trim((string) ($lg['langue'] ?? ''));
        if ($libelleLangue === '') {
            continue;
        }
        $idLangue = $this->resoudreOuCreerReferentiel('langue', $libelleLangue);

        \App\Models\LangueCollaborateur::create([
            'id_personnel' => $personnel->id,
            'id_langue' => $idLangue,
            'niveau' => is_numeric($lg['niveau'] ?? null) ? (float) $lg['niveau'] : 3.0,
        ]);
    }
}

private function resoudreOuCreerCompetence(string $valeur): ?int
{
    if (!Schema::hasTable('competence')) {
        return null;
    }

    $colonne = Schema::hasColumn('competence', 'descri')
        ? 'descri'
        : (Schema::hasColumn('competence', 'libelle') ? 'libelle' : 'nom');

    $cible = $this->normaliserCleOuValeur($valeur);
    $existant = DB::table('competence')
        ->whereNotNull($colonne)
        ->get()
        ->first(fn ($item) => $this->normaliserCleOuValeur((string) ($item->{$colonne} ?? '')) === $cible);

    if ($existant) {
        return (int) $existant->id;
    }

    $insert = [$colonne => $valeur];
    if (Schema::hasColumn('competence', 'created_at')) {
        $insert['created_at'] = now();
        $insert['updated_at'] = now();
    }

    return (int) DB::table('competence')->insertGetId($insert);
}

    private function decoderJsonColonne(?string $valeur, string $nomColonne): array
    {
        if ($valeur === null || trim($valeur) === '') {
            return [];
        }

        $decode = json_decode($valeur, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decode)) {
            throw new \InvalidArgumentException("JSON invalide dans la colonne « {$nomColonne} ».");
        }

        return $decode;
    }

    private function resoudreOuCreerReferentiel(string $table, ?string $valeur): ?int
    {
        $valeur = trim((string) $valeur);
        if ($valeur === '' || !Schema::hasTable($table)) {
            return null;
        }

        $colonneLibelle = Schema::hasColumn($table, 'libelle')
            ? 'libelle'
            : (Schema::hasColumn($table, 'nom') ? 'nom' : null);

        if (!$colonneLibelle) {
            return null;
        }

        $cible = $this->normaliserCleOuValeur($valeur);
        $existant = DB::table($table)
            ->whereNotNull($colonneLibelle)
            ->get()
            ->first(fn ($item) => $this->normaliserCleOuValeur((string) ($item->{$colonneLibelle} ?? '')) === $cible);

        if ($existant) {
            return (int) $existant->id;
        }

        $insert = [$colonneLibelle => $valeur];

        if ($table === 'departement' && Schema::hasColumn('departement', 'department_code')) {
            $insert['department_code'] = mb_strtoupper($valeur, 'UTF-8');
        }

        if (Schema::hasColumn($table, 'code')) {
            $insert['code'] = Str::upper(Str::slug($valeur, '_'));
        }
        if (Schema::hasColumn($table, 'created_at')) {
            $insert['created_at'] = now();
            $insert['updated_at'] = now();
        }

        return (int) DB::table($table)->insertGetId($insert);
    }

    private function resoudreOuCreerPoste(?string $intitulePoste, ?int $idDepartement): ?int
{
    $intitule = trim((string) $intitulePoste);
    if ($intitule === '' || !Schema::hasTable('poste')) {
        return null;
    }

    $colonne = Schema::hasColumn('poste', 'intitule')
        ? 'intitule'
        : (Schema::hasColumn('poste', 'libelle') ? 'libelle' : 'nom');

    $cible = $this->normaliserCleOuValeur($intitule);
    $existant = DB::table('poste')
        ->whereNotNull($colonne)
        ->get()
        ->first(fn ($item) => $this->normaliserCleOuValeur((string) ($item->{$colonne} ?? '')) === $cible);

    if ($existant) {
        return (int) $existant->id;
    }

    $insert = [$colonne => $intitule];
    if ($idDepartement && Schema::hasColumn('poste', 'id_departement')) {
        $insert['id_departement'] = $idDepartement;
    }
    if (Schema::hasColumn('poste', 'created_at')) {
        $insert['created_at'] = now();
        $insert['updated_at'] = now();
    }

    return (int) DB::table('poste')->insertGetId($insert);
}

    private function resoudreRoleSysteme(?string $roleSaisi): ?int
    {
        if (!Schema::hasTable('role')) {
            return null;
        }

        $cibleNorm = $this->normaliserCleOuValeur(
            trim((string) $roleSaisi) !== '' ? (string) $roleSaisi : 'COLLABORATEUR'
        );

        $aCode = Schema::hasColumn('role', 'code');
        $aLibelle = Schema::hasColumn('role', 'libelle');

        if (!$aCode && !$aLibelle) {
            return null;
        }

        $roles = DB::table('role')->get();

        $role = $roles->first(function ($item) use ($cibleNorm, $aCode, $aLibelle) {
            $matchCode = $aCode && $this->normaliserCleOuValeur((string) ($item->code ?? '')) === $cibleNorm;
            $matchLibelle = $aLibelle && $this->normaliserCleOuValeur((string) ($item->libelle ?? '')) === $cibleNorm;

            return $matchCode || $matchLibelle;
        });

        if ($role) {
            return (int) $role->id;
        }

        $defautNorm = $this->normaliserCleOuValeur('collaborateur');

        $defaut = $roles->first(function ($item) use ($defautNorm, $aCode, $aLibelle) {
            $matchCode = $aCode && $this->normaliserCleOuValeur((string) ($item->code ?? '')) === $defautNorm;
            $matchLibelle = $aLibelle && $this->normaliserCleOuValeur((string) ($item->libelle ?? '')) === $defautNorm;

            return $matchCode || $matchLibelle;
        });

        return $defaut ? (int) $defaut->id : null;
    }

    private function genererLoginUnique(string $prenom, string $nom): string
    {
        $base = Str::lower(Str::ascii($prenom)) . '.' . Str::lower(Str::ascii($nom));
        $base = preg_replace('/[^a-z0-9.]+/', '', $base);
        $base = trim($base, '.') ?: 'collaborateur';

        if (!Schema::hasTable('utilisateur')) {
            return $base;
        }

        $login = $base;
        $compteur = 1;

        while (DB::table('utilisateur')->where('login', $login)->exists()) {
            $login = $base . $compteur;
            $compteur++;
        }

        return $login;
    }

    private function supprimerBom(string $texte): string
    {
        return preg_replace('/^\xEF\xBB\xBF/', '', $texte) ?? $texte;
    }

    private function normaliserCleOuValeur(string $texte): string
    {
        // Supprime les espaces superflus et met en minuscules UTF-8 en préservant les accents
        $clean = preg_replace('/\s+/u', ' ', trim($texte));
        return mb_strtolower((string) $clean, 'UTF-8');
    }
    private function resoudreOuCreerFiliere(string $valeur): ?int
{
    $valeur = trim($valeur);
    if ($valeur === '' || !Schema::hasTable('filiere')) {
        return null;
    }

    $colonneLibelle = Schema::hasColumn('filiere', 'libelle')
        ? 'libelle'
        : (Schema::hasColumn('filiere', 'nom') ? 'nom' : null);

    if (!$colonneLibelle) {
        return null;
    }

    $cible = $this->normaliserCleOuValeur($valeur);
    $existant = DB::table('filiere')
        ->whereNotNull($colonneLibelle)
        ->get()
        ->first(fn ($item) => $this->normaliserCleOuValeur((string) ($item->{$colonneLibelle} ?? '')) === $cible);

    if ($existant) {
        return (int) $existant->id;
    }

    $insert = [$colonneLibelle => $valeur];
    if (Schema::hasColumn('filiere', 'code')) {
        $insert['code'] = Str::upper(Str::slug($valeur, '_'));
    }
    if (Schema::hasColumn('filiere', 'created_at')) {
        $insert['created_at'] = now();
        $insert['updated_at'] = now();
    }

    try {
        return (int) DB::table('filiere')->insertGetId($insert);
    } catch (\Illuminate\Database\QueryException $e) {
        if (($e->errorInfo[0] ?? null) === '23505' && DB::getDriverName() === 'pgsql') {
            $seq = DB::selectOne("SELECT pg_get_serial_sequence(?, 'id') AS seq", ['filiere']);
            if ($seq && !empty($seq->seq)) {
                DB::statement(
                    "SELECT setval(?, COALESCE((SELECT MAX(id) FROM \"filiere\"), 1), (SELECT EXISTS(SELECT 1 FROM \"filiere\")))",
                    [$seq->seq]
                );
                return (int) DB::table('filiere')->insertGetId($insert);
            }
        }
        throw $e;
    }
}
}
