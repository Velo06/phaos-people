<?php

namespace App\Http\Controllers;

use App\Models\CircuitValidation;
use App\Models\DemandeAbsence;
use App\Models\Personnel;
use App\Models\SoldeConge;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class DashboardController extends Controller
{
    private const STATUTS_EN_COURS = ['EN_ATTENTE', 'EN_COURS'];
    private const STATUTS_CLOTURES = ['VALIDE', 'REFUSE'];

    // Dans DashboardController.php
    public function index()
    {
        $user = auth()->user();
        $user?->loadMissing('role');

        $roleCode = strtoupper(trim((string) ($user?->role?->code ?? '')));

        // 1. Direction / Administration générale
        if (in_array($roleCode, ['DIRECTION', 'DG', 'ADMIN', 'ADMINISTRATEUR'], true)) {
            return $this->direction();
        }

        // 2. Ressources Humaines
        if (in_array($roleCode, ['RH', 'RESSOURCES_HUMAINES'], true)) {
            return $this->rh();
        }

        // 3. Chef hiérarchique (encadre au moins un collaborateur direct)
        if ($user && $user->id_personnel && Personnel::where('id_chef_hierarchique', (int) $user->id_personnel)->exists()) {
            return $this->chefHierarchique();
        }

        // 4. Collaborateur par défaut
        return $this->collaborateur();
    }

    public function direction()
    {
        $utilisateur = auth()->user();
        $idPersonnelDir = (int) $utilisateur->id_personnel;
        $dir = Personnel::with(['posteActuel', 'departement'])->findOrFail($idPersonnelDir);

        $tousCollaborateurs = Personnel::with(['posteActuel', 'departement', 'utilisateur'])
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $tousIds = $tousCollaborateurs->pluck('id')->map(fn ($id) => (int) $id)->all();

        // 1. DEMANDES D'ABSENCE À VALIDER (étape Direction ou subordonné direct)
        $etapesActives = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->get();

        $etapesDirectionIds = $etapesActives
            ->filter(function ($e) use ($utilisateur) {
                $codeRole = strtoupper(trim((string) ($e->roleResponsable?->code ?? '')));
                return in_array($codeRole, ['DIRECTION', 'DG', 'ADMIN', 'ADMINISTRATEUR'], true)
                    || ($utilisateur->id_role && (int) $e->id_role_responsable === (int) $utilisateur->id_role);
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $etapesChefIds = $etapesActives
            ->filter(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $demandesAValider = DemandeAbsence::with(['personnel', 'typeAbsence', 'statut', 'etapeCourante'])
            ->whereNotNull('etape_circuit_courant')
            ->where('id_personnel', '!=', $idPersonnelDir)
            ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES))
            ->where(function ($q) use ($etapesDirectionIds, $etapesChefIds, $idPersonnelDir) {
                if (!empty($etapesDirectionIds)) {
                    $q->whereIn('etape_circuit_courant', $etapesDirectionIds);
                }
                if (!empty($etapesChefIds)) {
                    $q->orWhere(function ($sub) use ($etapesChefIds, $idPersonnelDir) {
                        $sub->whereIn('etape_circuit_courant', $etapesChefIds)
                            ->whereHas('personnel', fn ($p) => $p->where('id_chef_hierarchique', $idPersonnelDir));
                    });
                }
            })
            ->orderByDesc('date_heure_demande')
            ->get();

        // 2. SUIVI ONBOARDING GLOBAL
        $progressionsOnboarding = $tousCollaborateurs->map(fn ($p) => $this->calculerEtatOnboarding($p));
        $nbTotal = $tousCollaborateurs->count();
        $onboardingTermines = $progressionsOnboarding->where('statut', 'TERMINE')->count();
        $onboardingEnCours = $progressionsOnboarding->where('statut', '!=', 'TERMINE')->count();
        $tauxMoyenOnboarding = $nbTotal > 0 ? (int) round($progressionsOnboarding->avg('pourcentage')) : 100;

        // 3. TAUX D'ABSENTÉISME GLOBAL (Mois courant)
        $debutMois = Carbon::today()->startOfMonth();
        $finMois = Carbon::today()->endOfMonth();
        $statsAbsenteisme = $this->calculerStatsAbsenteismeEquipe($tousIds, $debutMois, $finMois);

        // 4. COMPTES COLLABORATEURS À VALIDER
        $comptesSummary = $this->compterComptesEnAttente();

        return Inertia::render('Dashboard/Direction', [
            'direction' => [
                'nom_complet' => trim(($dir->prenom ?? '') . ' ' . ($dir->nom ?? '')),
                'poste' => $dir->posteActuel?->libelle ?? $dir->posteActuel?->nom ?? 'Direction Générale',
                'effectif_total' => $nbTotal,
            ],
            'validationsSummary' => [
                'a_valider_count' => $demandesAValider->count(),
                'dernieres_demandes' => $demandesAValider->take(4)->map(fn ($d) => [
                    'id' => $d->id,
                    'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                    'type_absence' => $d->typeAbsence?->libelle,
                    'date_debut' => $d->date_debut,
                    'date_fin' => $d->date_fin ?? $d->date_debut,
                    'hors_delai' => (bool) $d->hors_delai,
                ])->all(),
            ],
            'onboardingSummary' => [
                'taux_moyen' => $tauxMoyenOnboarding,
                'termines_count' => $onboardingTermines,
                'en_cours_count' => $onboardingEnCours,
                'total_effectif' => $nbTotal,
            ],
            'absenteismeSummary' => [
                'mois_libelle' => $debutMois->translatedFormat('F Y'),
                'taux_absenteisme' => $statsAbsenteisme['taux_global'],
                'jours_absence_total' => $statsAbsenteisme['jours_absence_total'],
                'jours_ouvrables_total' => $statsAbsenteisme['jours_ouvrables_equipe'],
                'collaborateurs_absents_count' => $statsAbsenteisme['collaborateurs_concernes'],
            ],
            'comptesSummary' => $comptesSummary,
        ]);
    }

    public function collaborateur()
    {
        $utilisateur = auth()->user(); // App\Models\Utilisateur
        $idPersonnel = (int) $utilisateur->id_personnel;
        $annee = Carbon::today()->year;

        $personnel = Personnel::with(['posteActuel', 'departement', 'utilisateur.role'])
            ->findOrFail($idPersonnel);

        // =========================================================================
        // 1. ABSENCES & VALIDATIONS
        // =========================================================================
        $soldeAnnee = SoldeConge::where('id_personnel', $idPersonnel)
            ->where('annee', $annee)
            ->first();

        $soldeDisponible = $soldeAnnee
            ? ((float) $soldeAnnee->solde_acquis + (float) $soldeAnnee->reliquat_precedent - (float) $soldeAnnee->solde_pris)
            : 0.0;

        $mesDemandes = DemandeAbsence::with(['typeAbsence', 'statut', 'etapeCourante'])
            ->where('id_personnel', $idPersonnel)
            ->orderByDesc('date_heure_demande')
            ->get();

        $demandesEnCours = $mesDemandes
            ->filter(fn ($d) => in_array($d->statut?->code, self::STATUTS_EN_COURS, true))
            ->values();

        $nbValidees = $mesDemandes->filter(fn ($d) => $d->statut?->code === 'VALIDE')->count();
        $nbRefusees = $mesDemandes->filter(fn ($d) => $d->statut?->code === 'REFUSE')->count();

        $nbInterimsAVenir = DemandeAbsence::where('id_interim', $idPersonnel)
            ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
            ->where(function ($q) {
                $today = Carbon::today()->toDateString();
                $q->where('date_fin', '>=', $today)
                  ->orWhere(fn ($sub) => $sub->whereNull('date_fin')->where('date_debut', '>=', $today));
            })
            ->count();

        // Vérifier si le collaborateur a également des validations à traiter (Chef hiérarchique / Validateur)
        $nbValidationsATraiter = $this->compterValidationsATraiter($utilisateur, $idPersonnel);

        $absencesSummary = [
            'solde_disponible' => $soldeDisponible,
            'solde_pris' => (float) ($soldeAnnee?->solde_pris ?? 0),
            'en_cours_count' => $demandesEnCours->count(),
            'validees_count' => $nbValidees,
            'refusees_count' => $nbRefusees,
            'interims_a_venir_count' => $nbInterimsAVenir,
            'validations_a_traiter_count' => $nbValidationsATraiter,
            'dernieres_en_cours' => $demandesEnCours->take(3)->map(fn ($d) => [
                'id' => $d->id,
                'type_absence' => $d->typeAbsence?->libelle,
                'date_debut' => $d->date_debut,
                'date_fin' => $d->date_fin ?? $d->date_debut,
                'statut_code' => $d->statut?->code,
                'statut_libelle' => $d->statut?->libelle,
                'etape_courante' => $d->etapeCourante ? [
                    'ordre' => $d->etapeCourante->ordre,
                    'libelle' => $d->etapeCourante->libelle,
                ] : null,
            ])->all(),
        ];

        // =========================================================================
        // 2. COMPLÉTUDE DU DOSSIER RH
        // =========================================================================
        $dossierSummary = $this->calculerCompletudeDossier($personnel);

        // =========================================================================
        // 3. ÉTAT ONBOARDING
        // =========================================================================
        $onboardingSummary = $this->calculerEtatOnboarding($personnel);

        return Inertia::render('Dashboard/Collaborateur', [
            'collaborateur' => [
                'nom_complet' => trim(($personnel->prenom ?? '') . ' ' . ($personnel->nom ?? '')),
                'matricule' => $personnel->matricule ?? null,
                'poste' => $personnel->posteActuel?->libelle ?? $personnel->posteActuel?->nom ?? 'Collaborateur',
                'service' => $personnel->departement?->libelle ?? $personnel->departement?->nom ?? null,
            ],
            'absencesSummary' => $absencesSummary,
            'dossierSummary' => $dossierSummary,
            'onboardingSummary' => $onboardingSummary,
        ]);
    }

    private function compterValidationsATraiter($utilisateur, int $idPersonnel): int
    {
        $roleId = $utilisateur->id_role ?? $utilisateur->role?->id;
        $estChef = Personnel::where('id_chef_hierarchique', $idPersonnel)->exists();

        $etapesUser = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->get()
            ->filter(function ($etape) use ($roleId, $estChef) {
                if ($roleId !== null && (int) $etape->id_role_responsable === (int) $roleId) {
                    return true;
                }
                return CircuitValidation::estEtapeChefHierarchique($etape) && $estChef;
            });

        if ($etapesUser->isEmpty()) {
            return 0;
        }

        $etapesChefIds = $etapesUser
            ->filter(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $etapesGlobalesIds = $etapesUser
            ->reject(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        return DemandeAbsence::whereNotNull('etape_circuit_courant')
            ->where('id_personnel', '!=', $idPersonnel)
            ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES))
            ->where(function ($q) use ($etapesChefIds, $etapesGlobalesIds, $idPersonnel) {
                if (!empty($etapesGlobalesIds)) {
                    $q->whereIn('etape_circuit_courant', $etapesGlobalesIds);
                }
                if (!empty($etapesChefIds)) {
                    $q->orWhere(function ($sub) use ($etapesChefIds, $idPersonnel) {
                        $sub->whereIn('etape_circuit_courant', $etapesChefIds)
                            ->whereHas('personnel', fn ($p) => $p->where('id_chef_hierarchique', $idPersonnel));
                    });
                }
            })
            ->count();
    }

    private function calculerCompletudeDossier(Personnel $personnel): array
    {
        // Liste des champs / pièces attendus (seuls ceux existants sur le modèle/table sont évalués)
        $criteres = [
            ['champ' => 'telephone', 'label' => 'Numéro de téléphone'],
            ['champ' => 'email', 'label' => 'Adresse e-mail'],
            ['champ' => 'adresse', 'label' => 'Adresse postale'],
            ['champ' => 'date_naissance', 'label' => 'Date de naissance'],
            ['champ' => 'cin', 'label' => 'Numéro CIN / Passeport'],
            ['champ' => 'numero_cnaps', 'label' => 'Numéro CNaPS'],
            ['champ' => 'rib', 'label' => 'Coordonnées bancaires (RIB)'],
            ['champ' => 'contact_urgence_nom', 'label' => 'Contact d’urgence'],
        ];

        $colonnesTable = Schema::getColumnListing($personnel->getTable());
        $itemsEvalues = [];

        foreach ($criteres as $c) {
            if (in_array($c['champ'], $colonnesTable, true)) {
                $val = $personnel->{$c['champ']};
                $itemsEvalues[] = [
                    'label' => $c['label'],
                    'complet' => !empty(trim((string) $val)),
                ];
            }
        }

        // Fallback si la table utilise d'autres noms de colonnes
        if (empty($itemsEvalues)) {
            $itemsEvalues = [
                ['label' => 'Identité & état civil', 'complet' => !empty($personnel->nom) && !empty($personnel->prenom)],
                ['label' => 'Affectation poste', 'complet' => !empty($personnel->id_poste)],
                ['label' => 'Rattachement hiérarchique', 'complet' => !empty($personnel->id_chef_hierarchique)],
            ];
        }

        $total = count($itemsEvalues);
        $completes = collect($itemsEvalues)->where('complet', true)->count();
        $manquants = collect($itemsEvalues)->where('complet', false)->pluck('label')->values()->all();
        $pourcentage = $total > 0 ? (int) round(($completes / $total) * 100) : 100;

        return [
            'pourcentage' => $pourcentage,
            'completes' => $completes,
            'total' => $total,
            'manquants' => $manquants,
            'est_complet' => $pourcentage === 100,
        ];
    }

    private function calculerEtatOnboarding(Personnel $personnel): array
    {
        // Si une relation onboarding / tachesOnboarding existe sur Personnel, on l'exploite dynamiquement
        if (method_exists($personnel, 'onboarding') && $personnel->onboarding) {
            $ob = $personnel->onboarding;
            $etapes = method_exists($ob, 'etapes') ? $ob->etapes : collect();
            $total = $etapes->count();
            $faites = $etapes->where('est_termine', true)->count();
            $pourcentage = $total > 0 ? (int) round(($faites / $total) * 100) : (int) ($ob->progression ?? 100);

            return [
                'statut' => $pourcentage >= 100 ? 'TERMINE' : ($pourcentage > 0 ? 'EN_COURS' : 'NON_DEMARRE'),
                'libelle_statut' => $pourcentage >= 100 ? 'Intégration terminée' : ($pourcentage > 0 ? 'Intégration en cours' : 'À démarrer'),
                'pourcentage' => $pourcentage,
                'etapes_faites' => $faites,
                'etapes_total' => $total,
                'prochaine_etape' => $etapes->firstWhere('est_termine', false)?->libelle ?? null,
            ];
        }

        // Fallback structuré si le module onboarding n'est pas encore relié en base
        $etapes = [
            ['label' => 'Création du compte SIRH', 'fait' => true],
            ['label' => 'Affectation poste & service', 'fait' => !empty($personnel->id_poste)],
            ['label' => 'Validation du dossier administratif', 'fait' => false],
            ['label' => 'Remise des équipements & accès', 'fait' => false],
        ];

        $total = count($etapes);
        $faites = collect($etapes)->where('fait', true)->count();
        $pourcentage = (int) round(($faites / $total) * 100);

        return [
            'statut' => $pourcentage >= 100 ? 'TERMINE' : 'EN_COURS',
            'libelle_statut' => $pourcentage >= 100 ? 'Intégration terminée' : 'Intégration en cours',
            'pourcentage' => $pourcentage,
            'etapes_faites' => $faites,
            'etapes_total' => $total,
            'prochaine_etape' => collect($etapes)->firstWhere('fait', false)['label'] ?? null,
        ];
    }

    public function chefHierarchique()
    {
        $utilisateur = auth()->user(); // App\Models\Utilisateur
        $idChef = (int) $utilisateur->id_personnel;
        $chef = Personnel::with(['posteActuel', 'departement'])->findOrFail($idChef);

        $subordonnes = Personnel::with(['posteActuel', 'departement'])
            ->where('id_chef_hierarchique', $idChef)
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $subordonneIds = $subordonnes->pluck('id')->map(fn ($id) => (int) $id)->all();

        // 1. DEMANDES D'ABSENCE À VALIDER PAR CE CHEF HIÉRARCHIQUE
        $etapesChefIds = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->get()
            ->filter(fn ($e) => CircuitValidation::estEtapeChefHierarchique($e))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $demandesAValider = (!empty($etapesChefIds) && !empty($subordonneIds))
            ? DemandeAbsence::with(['personnel', 'typeAbsence', 'statut', 'etapeCourante'])
                ->whereIn('etape_circuit_courant', $etapesChefIds)
                ->whereIn('id_personnel', $subordonneIds)
                ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES))
                ->orderByDesc('date_heure_demande')
                ->get()
            : collect();

        // 2. SYNTHÈSE ONBOARDING DE L'ÉQUIPE
        $progressionsOnboarding = $subordonnes->map(fn ($p) => $this->calculerEtatOnboarding($p));
        $nbEquipe = $subordonnes->count();
        $onboardingTermines = $progressionsOnboarding->where('statut', 'TERMINE')->count();
        $onboardingEnCours = $progressionsOnboarding->where('statut', '!=', 'TERMINE')->count();
        $tauxMoyenOnboarding = $nbEquipe > 0
            ? (int) round($progressionsOnboarding->avg('pourcentage'))
            : 100;

        // 3. SYNTHÈSE TAUX D'ABSENTÉISME DE L'ÉQUIPE (Mois courant)
        $debutMois = Carbon::today()->startOfMonth();
        $finMois = Carbon::today()->endOfMonth();
        $statsAbsenteisme = $this->calculerStatsAbsenteismeEquipe($subordonneIds, $debutMois, $finMois);

        return Inertia::render('Dashboard/ChefHierarchique', [
            'chef' => [
                'nom_complet' => trim(($chef->prenom ?? '') . ' ' . ($chef->nom ?? '')),
                'poste' => $chef->posteActuel?->libelle ?? $chef->posteActuel?->nom ?? 'Responsable hiérarchique',
                'service' => $chef->departement?->libelle ?? $chef->departement?->nom ?? null,
                'effectif_equipe' => $nbEquipe,
            ],
            'validationsSummary' => [
                'a_valider_count' => $demandesAValider->count(),
                'dernieres_demandes' => $demandesAValider->take(4)->map(fn ($d) => [
                    'id' => $d->id,
                    'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                    'type_absence' => $d->typeAbsence?->libelle,
                    'date_debut' => $d->date_debut,
                    'date_fin' => $d->date_fin ?? $d->date_debut,
                    'hors_delai' => (bool) $d->hors_delai,
                ])->all(),
            ],
            'onboardingEquipeSummary' => [
                'taux_moyen' => $tauxMoyenOnboarding,
                'termines_count' => $onboardingTermines,
                'en_cours_count' => $onboardingEnCours,
                'total_equipe' => $nbEquipe,
            ],
            'absenteismeEquipeSummary' => [
                'mois_libelle' => $debutMois->translatedFormat('F Y'),
                'taux_absenteisme' => $statsAbsenteisme['taux_global'],
                'jours_absence_total' => $statsAbsenteisme['jours_absence_total'],
                'jours_ouvrables_equipe' => $statsAbsenteisme['jours_ouvrables_equipe'],
                'collaborateurs_absents_count' => $statsAbsenteisme['collaborateurs_concernes'],
            ],
        ]);
    }

    private function calculerStatsAbsenteismeEquipe(array $subordonneIds, Carbon $debutMois, Carbon $finMois): array
    {
        $nbEffectif = count($subordonneIds);
        if ($nbEffectif === 0) {
            return [
                'taux_global' => 0.0,
                'jours_absence_total' => 0.0,
                'jours_ouvrables_equipe' => 0,
                'collaborateurs_concernes' => 0,
            ];
        }

        // Jours ouvrés théoriques du mois (Lundi -> Vendredi)
        $joursOuvresMois = 0;
        $cursor = $debutMois->copy();
        while ($cursor->lte($finMois)) {
            if ($cursor->isWeekday()) {
                $joursOuvresMois++;
            }
            $cursor->addDay();
        }

        $joursOuvrablesEquipe = $joursOuvresMois * $nbEffectif;

        $absencesValidees = DemandeAbsence::with('typeAbsence')
            ->whereIn('id_personnel', $subordonneIds)
            ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
            ->where('date_debut', '<=', $finMois->toDateString())
            ->where(function ($q) use ($debutMois) {
                $q->where('date_fin', '>=', $debutMois->toDateString())
                ->orWhere(fn ($sub) => $sub->whereNull('date_fin')->where('date_debut', '>=', $debutMois->toDateString()));
            })
            ->get();

        $joursAbsenceTotal = 0.0;
        $idsConcernes = [];

        foreach ($absencesValidees as $abs) {
            $d1 = Carbon::parse($abs->date_debut)->startOfDay()->max($debutMois);
            $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->startOfDay()->min($finMois);

            if ($d2->gte($d1)) {
                $jours = 0;
                $c = $d1->copy();
                while ($c->lte($d2)) {
                    if ($c->isWeekday()) {
                        $jours++;
                    }
                    $c->addDay();
                }

                if ($jours > 0) {
                    $joursAbsenceTotal += $jours;
                    $idsConcernes[(int) $abs->id_personnel] = true;
                }
            }
        }

        $tauxGlobal = $joursOuvrablesEquipe > 0
            ? round(($joursAbsenceTotal / $joursOuvrablesEquipe) * 100, 1)
            : 0.0;

        return [
            'taux_global' => $tauxGlobal,
            'jours_absence_total' => $joursAbsenceTotal,
            'jours_ouvrables_equipe' => $joursOuvrablesEquipe,
            'collaborateurs_concernes' => count($idsConcernes),
        ];
    }

    public function rh()
    {
        $utilisateur = auth()->user();
        $idPersonnelRh = (int) $utilisateur->id_personnel;
        $rh = Personnel::with(['posteActuel', 'departement'])->findOrFail($idPersonnelRh);

        $tousCollaborateurs = Personnel::with(['posteActuel', 'departement', 'utilisateur'])
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $tousIds = $tousCollaborateurs->pluck('id')->map(fn ($id) => (int) $id)->all();

        // 1. DEMANDES D'ABSENCE À VALIDER À L'ÉTAPE RH
        $etapesRhIds = CircuitValidation::with('roleResponsable')
            ->where('circuit', 'ABSENCE')
            ->where('est_actif', true)
            ->get()
            ->filter(function ($e) use ($utilisateur) {
                $codeRole = strtoupper(trim((string) ($e->roleResponsable?->code ?? '')));
                return in_array($codeRole, ['RH', 'RESSOURCES_HUMAINES'], true)
                    || (int) $e->id_role_responsable === (int) $utilisateur->id_role;
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $demandesAValider = !empty($etapesRhIds)
            ? DemandeAbsence::with(['personnel', 'typeAbsence', 'statut', 'etapeCourante'])
                ->whereIn('etape_circuit_courant', $etapesRhIds)
                ->where('id_personnel', '!=', $idPersonnelRh)
                ->whereHas('statut', fn ($q) => $q->whereNotIn('code', self::STATUTS_CLOTURES))
                ->orderByDesc('date_heure_demande')
                ->get()
            : collect();

        // 2. SUIVI ONBOARDING GLOBAL
        $progressionsOnboarding = $tousCollaborateurs->map(fn ($p) => $this->calculerEtatOnboarding($p));
        $nbTotal = $tousCollaborateurs->count();
        $onboardingTermines = $progressionsOnboarding->where('statut', 'TERMINE')->count();
        $onboardingEnCours = $progressionsOnboarding->where('statut', '!=', 'TERMINE')->count();
        $tauxMoyenOnboarding = $nbTotal > 0 ? (int) round($progressionsOnboarding->avg('pourcentage')) : 100;

        // 3. TAUX D'ABSENTÉISME GLOBAL (Mois courant)
        $debutMois = Carbon::today()->startOfMonth();
        $finMois = Carbon::today()->endOfMonth();
        $statsAbsenteisme = $this->calculerStatsAbsenteismeEquipe($tousIds, $debutMois, $finMois);

        // 4. COMPLÉTUDE DES DOSSIERS RH
        $completudes = $tousCollaborateurs->map(fn ($p) => $this->calculerCompletudeDossier($p));
        $dossiersComplets = $completudes->where('est_complet', true)->count();
        $dossiersIncomplets = $completudes->where('est_complet', false)->count();
        $tauxMoyenDossiers = $nbTotal > 0 ? (int) round($completudes->avg('pourcentage')) : 100;

        // 5. VALIDATION DES COMPTES COLLABORATEURS (comptes inactifs / en attente)
        $comptesEnAttente = $this->compterComptesEnAttente();

        return Inertia::render('Dashboard/Rh', [
            'rh' => [
                'nom_complet' => trim(($rh->prenom ?? '') . ' ' . ($rh->nom ?? '')),
                'poste' => $rh->poste?->libelle ?? $rh->poste?->nom ?? 'Responsable Ressources Humaines',
                'effectif_total' => $nbTotal,
            ],
            'validationsSummary' => [
                'a_valider_count' => $demandesAValider->count(),
                'dernieres_demandes' => $demandesAValider->take(4)->map(fn ($d) => [
                    'id' => $d->id,
                    'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                    'type_absence' => $d->typeAbsence?->libelle,
                    'date_debut' => $d->date_debut,
                    'date_fin' => $d->date_fin ?? $d->date_debut,
                    'hors_delai' => (bool) $d->hors_delai,
                ])->all(),
            ],
            'onboardingSummary' => [
                'taux_moyen' => $tauxMoyenOnboarding,
                'termines_count' => $onboardingTermines,
                'en_cours_count' => $onboardingEnCours,
                'total_effectif' => $nbTotal,
            ],
            'absenteismeSummary' => [
                'mois_libelle' => $debutMois->translatedFormat('F Y'),
                'taux_absenteisme' => $statsAbsenteisme['taux_global'],
                'jours_absence_total' => $statsAbsenteisme['jours_absence_total'],
                'jours_ouvrables_total' => $statsAbsenteisme['jours_ouvrables_equipe'],
                'collaborateurs_absents_count' => $statsAbsenteisme['collaborateurs_concernes'],
            ],
            'dossiersSummary' => [
                'taux_moyen' => $tauxMoyenDossiers,
                'complets_count' => $dossiersComplets,
                'incomplets_count' => $dossiersIncomplets,
                'total_effectif' => $nbTotal,
            ],
            'comptesSummary' => $comptesEnAttente,
        ]);
    }

    private function compterComptesEnAttente(): array
    {
        $tableUtilisateurs = (new \App\Models\Utilisateur())->getTable();
        $colonnes = Schema::getColumnListing($tableUtilisateurs);

        if (in_array('est_valide', $colonnes, true)) {
            $enAttente = \App\Models\Utilisateur::with('personnel')
                ->where('est_valide', false)
                ->orderByDesc('id')
                ->get();
            $validesCount = \App\Models\Utilisateur::where('est_valide', true)->count();
        } elseif (in_array('est_actif', $colonnes, true)) {
            $enAttente = \App\Models\Utilisateur::with('personnel')
                ->where('est_actif', false)
                ->orderByDesc('id')
                ->get();
            $validesCount = \App\Models\Utilisateur::where('est_actif', true)->count();
        } elseif (in_array('statut', $colonnes, true)) {
            $enAttente = \App\Models\Utilisateur::with('personnel')
                ->whereIn('statut', ['EN_ATTENTE', 'INACTIF', 'A_VALIDER'])
                ->orderByDesc('id')
                ->get();
            $validesCount = \App\Models\Utilisateur::whereIn('statut', ['VALIDE', 'ACTIF'])->count();
        } else {
            // Fallback : collaborateurs sans compte utilisateur vs avec compte utilisateur
            $sansCompte = Personnel::doesntHave('utilisateur')->orderBy('nom')->get();
            $validesCount = Personnel::has('utilisateur')->count();

            return [
                'en_attente_count' => $sansCompte->count(),
                'valides_count' => $validesCount,
                'total_count' => $sansCompte->count() + $validesCount,
                'derniers_comptes' => $sansCompte->take(4)->map(fn ($p) => [
                    'id' => $p->id,
                    'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
                    'identifiant' => $p->email_pro ?? $p->matricule ?? 'Compte non créé',
                ])->all(),
            ];
        }

        return [
            'en_attente_count' => $enAttente->count(),
            'valides_count' => $validesCount,
            'total_count' => $enAttente->count() + $validesCount,
            'derniers_comptes' => $enAttente->take(4)->map(fn ($u) => [
                'id' => $u->id,
                'nom_complet' => $u->personnel
                    ? trim(($u->personnel->prenom ?? '') . ' ' . ($u->personnel->nom ?? ''))
                    : $u->login,
                'identifiant' => $u->login,
            ])->all(),
        ];
    }
}
