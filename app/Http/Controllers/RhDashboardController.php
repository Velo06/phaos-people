<?php

namespace App\Http\Controllers;

use App\Models\DemandeAbsence;
use App\Models\TypeAbsence;
use App\Models\TypePermission;
use App\Models\TypeDocument;
use App\Models\Personnel;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Illuminate\Support\Facades\DB;

class RhDashboardController extends Controller
{
    /**
     * 1. Détail Suivi Onboarding Global (hors dashboard)
     */
    public function suiviOnboarding()
    {
        $personnels = Personnel::with(['posteActuel', 'departement', 'chefHierarchique'])
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $collaborateurs = $personnels->map(function ($p) {
            $etapes = $this->evaluerEtapesOnboarding($p);
            $total = count($etapes);
            $faites = collect($etapes)->where('fait', true)->count();
            $pourcentage = $total > 0 ? (int) round(($faites / $total) * 100) : 100;

            return [
                'id' => $p->id,
                'matricule' => $p->matricule ?? null,
                'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
                'poste' => $p->posteActuel?->libelle ?? $p->posteActuel?->nom ?? '—',
                'service' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
                'manager' => $p->chefHierarchique
                    ? trim(($p->chefHierarchique->prenom ?? '') . ' ' . ($p->chefHierarchique->nom ?? ''))
                    : 'Aucun N+1',
                'date_embauche' => $p->date_embauche ?? $p->date_entree ?? null,
                'statut' => $pourcentage >= 100 ? 'TERMINE' : ($pourcentage > 0 ? 'EN_COURS' : 'NON_DEMARRE'),
                'pourcentage' => $pourcentage,
                'etapes_faites' => $faites,
                'etapes_total' => $total,
                'etapes' => $etapes,
            ];
        });

        return Inertia::render('RH/SuiviOnboarding', [
            'collaborateurs' => $collaborateurs,
        ]);
    }

    /**
     * 2. Détail Taux d'Absentéisme Global (hors dashboard)
     */
    public function tauxAbsenteisme(Request $request)
{
    $mois = $request->input('mois', Carbon::today()->format('Y-m'));
    $departementId = $request->input('departement_id');
    $typeAbsenceId = $request->input('type_absence_id');
    $typePermissionId = $request->input('type_permission_id');

    $debutMois = Carbon::createFromFormat('Y-m', $mois)->startOfMonth();
    $finMois = $debutMois->copy()->endOfMonth();

    // Référentiels pour les filtres
    $typesAbsence = TypeAbsence::orderBy('libelle')->get(['id', 'code', 'libelle']);
    $typesPermission = class_exists(TypePermission::class)
        ? TypePermission::orderBy('libelle')->get(['id', 'code', 'libelle'])
        : collect();
    // var_dump($typesPermission);

    // Vérifier si le type sélectionné est bien "Permission"
    $typeAbsenceSelectionne = $typeAbsenceId
        ? $typesAbsence->firstWhere('id', (int) $typeAbsenceId)
        : null;

    $estPermission = $typeAbsenceSelectionne && (
        strtoupper(trim((string) ($typeAbsenceSelectionne->code ?? ''))) === 'PERMISSION'
        || str_contains(mb_strtolower((string) ($typeAbsenceSelectionne->libelle ?? '')), 'permission')
    );

    if (!$estPermission) {
        $typePermissionId = null;
    }

    // Collaborateurs filtrés par département si renseigné
    $queryPersonnels = Personnel::with(['posteActuel', 'departement'])
        ->where('statut', 'actif')
        ->orderBy('nom')
        ->orderBy('prenom');

    if (!empty($departementId)) {
        $queryPersonnels->where('id_departement', (int) $departementId);
    }

    $collaborateurs = $queryPersonnels->get();
    $collaborateurIds = $collaborateurs->pluck('id')->all();

    // Requête des absences validées/prises sur la période avec filtres type_absence / type_permission
    $queryAbsences = DemandeAbsence::with(['typeAbsence', 'typePermission', 'statut'])
        ->whereIn('id_personnel', $collaborateurIds)
        ->where(function ($q) use ($debutMois, $finMois) {
            $q->whereBetween('date_debut', [$debutMois->toDateString(), $finMois->toDateString()])
              ->orWhereBetween('date_fin', [$debutMois->toDateString(), $finMois->toDateString()])
              ->orWhere(function ($sub) use ($debutMois, $finMois) {
                  $sub->where('date_debut', '<=', $debutMois->toDateString())
                      ->where('date_fin', '>=', $finMois->toDateString());
              });
        })
        ->whereHas('statut', fn ($q) => $q->whereIn('code', ['VALIDE', 'APPROUVEE', 'ACCEPTEE']));

    if (!empty($typeAbsenceId)) {
        $queryAbsences->where('id_type_absence', (int) $typeAbsenceId);
    }

    if (!empty($typePermissionId)) {
        $queryAbsences->where('id_type_permission', (int) $typePermissionId);
    }

    $absences = $queryAbsences->get();

    // Calcul des jours ouvrables théoriques sur le mois
    $joursOuvrablesMois = $this->compterJoursOuvrables($debutMois, $finMois);

    $detailsCollaborateurs = $collaborateurs->map(function ($collab) use ($absences, $debutMois, $finMois, $joursOuvrablesMois) {
        $absencesCollab = $absences->where('id_personnel', $collab->id);
        $joursAbsence = $absencesCollab->sum(function ($abs) use ($debutMois, $finMois) {
            $d1 = Carbon::parse($abs->date_debut)->max($debutMois);
            $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->min($finMois);
            return $this->compterJoursOuvrables($d1, $d2);
        });

        $taux = $joursOuvrablesMois > 0
            ? round(($joursAbsence / $joursOuvrablesMois) * 100, 2)
            : 0;

        return [
            'id' => $collab->id,
            'matricule' => $collab->matricule,
            'nom_complet' => trim(($collab->prenom ?? '') . ' ' . ($collab->nom ?? '')),
            'departement' => $collab->departement?->libelle ?? '—',
            'poste' => $collab->posteActuel?->libelle ?? '—',
            'nb_demandes' => $absencesCollab->count(),
            'jours_absence' => $joursAbsence,
            'jours_ouvrables' => $joursOuvrablesMois,
            'taux' => $taux,
        ];
    })->values();

    $totalJoursAbsence = $detailsCollaborateurs->sum('jours_absence');
    $totalJoursOuvrables = $collaborateurs->count() * $joursOuvrablesMois;
    $tauxGlobal = $totalJoursOuvrables > 0
        ? round(($totalJoursAbsence / $totalJoursOuvrables) * 100, 2)
        : 0;

    // Série historique sur 12 mois (jusqu'au mois filtré)
    $serieMensuelle = [];
    $effectifActif = $collaborateurs->count();

    for ($i = 11; $i >= 0; $i--) {
        $mDebut = $debutMois->copy()->subMonths($i)->startOfMonth();
        $mFin = $mDebut->copy()->endOfMonth();
        $joursOuvrablesM = $this->compterJoursOuvrables($mDebut, $mFin);

        $queryM = DemandeAbsence::whereIn('id_personnel', $collaborateurIds)
            ->where(function ($q) use ($mDebut, $mFin) {
                $q->whereBetween('date_debut', [$mDebut->toDateString(), $mFin->toDateString()])
                    ->orWhereBetween('date_fin', [$mDebut->toDateString(), $mFin->toDateString()])
                    ->orWhere(function ($sub) use ($mDebut, $mFin) {
                        $sub->where('date_debut', '<=', $mDebut->toDateString())
                            ->where('date_fin', '>=', $mFin->toDateString());
                    });
            })
            ->whereHas('statut', fn ($q) => $q->whereIn('code', ['VALIDE', 'APPROUVEE', 'ACCEPTEE']));

        if (!empty($typeAbsenceId)) {
            $queryM->where('id_type_absence', (int) $typeAbsenceId);
        }

        if (!empty($typePermissionId)) {
            $queryM->where('id_type_permission', (int) $typePermissionId);
        }

        $joursM = $queryM->get()->sum(function ($abs) use ($mDebut, $mFin) {
            $d1 = Carbon::parse($abs->date_debut)->max($mDebut);
            $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->min($mFin);
            return $this->compterJoursOuvrables($d1, $d2);
        });

        $denomM = $effectifActif * $joursOuvrablesM;
        $tauxM = $denomM > 0 ? round(($joursM / $denomM) * 100, 2) : 0;

        $serieMensuelle[] = [
            'mois' => $mDebut->format('Y-m'),
            'label' => $mDebut->translatedFormat('M. Y'),
            'jours_absence' => (float) $joursM,
            'taux' => $tauxM,
        ];
    }

    return Inertia::render('RH/TauxAbsenteisme', [
        'filtres' => [
            'mois' => $mois,
            'departement_id' => $departementId ? (string) $departementId : '',
            'type_absence_id' => $typeAbsenceId ? (string) $typeAbsenceId : '',
            'type_permission_id' => $typePermissionId ? (string) $typePermissionId : '',
        ],
        'departements' => \App\Models\Departement::orderBy('libelle')->get(['id', 'libelle']),
        'typesAbsence' => $typesAbsence,
        'typesPermission' => $typesPermission,
        'resume' => [
            'mois_libelle' => $debutMois->translatedFormat('F Y'),
            'taux_global' => $tauxGlobal,
            'jours_absence_total' => $totalJoursAbsence,
            'jours_ouvrables_total' => $totalJoursOuvrables,
            'collaborateurs_absents' => $detailsCollaborateurs->where('jours_absence', '>', 0)->count(),
        ],
        'collaborateurs' => $detailsCollaborateurs,
        'serieMensuelle' => $serieMensuelle
    ]);
}

    /**
     * 3. Détail Complétude des Dossiers RH (hors dashboard)
     */
    public function completudeDossiers()
{
    $personnels = Personnel::with(['posteActuel', 'departement'])
        ->orderBy('nom')
        ->orderBy('prenom')
        ->get();

    $ids = $personnels->pluck('id')->map(fn ($id) => (int) $id)->all();

    $queryTypesDoc = TypeDocument::query();
    $colonnesTypeDoc = Schema::getColumnListing((new TypeDocument())->getTable());
    if (in_array('est_obligatoire', $colonnesTypeDoc, true)) {
        $queryTypesDoc->where('est_obligatoire', true);
    } elseif (in_array('obligatoire', $colonnesTypeDoc, true)) {
        $queryTypesDoc->where('obligatoire', true);
    }
    $typesDocumentsRequis = $queryTypesDoc->orderBy('libelle')->get();

    $tableDocs = Schema::hasTable('document_collaborateur') ? 'document_collaborateur' : 'documents';
    $documentsParPersonnel = !empty($ids)
        ? DB::table($tableDocs)->whereIn('id_personnel', $ids)->get()->groupBy('id_personnel')
        : collect();

    $dossiers = $personnels->map(function ($p) use ($typesDocumentsRequis, $documentsParPersonnel) {
        $stats = DashboardController::calculerCompletudeDossier($p, $typesDocumentsRequis, $documentsParPersonnel);

        return [
            'id' => $p->id,
            'matricule' => $p->matricule ?? null,
            'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
            'poste' => $p->posteActuel?->libelle ?? $p->posteActuel?->nom ?? '—',
            'service' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
            'pourcentage' => $stats['pourcentage'],
            'completes' => $stats['completes'],
            'total' => $stats['total'],
            'est_complet' => $stats['est_complet'],
            'manquants_collaborateur' => $stats['manquants_collaborateur'],
            'manquants_entreprise' => $stats['manquants_entreprise'],
            'manquants' => $stats['manquants'],
        ];
    })->sortBy('pourcentage')->values();

    return Inertia::render('RH/CompletudeDossiers', [
        'dossiers' => $dossiers,
    ]);
}

private function evaluerEtapesOnboarding(Personnel $personnel): array
{
    $toutesEtapes = \App\Models\EtapeOnboarding::orderBy('id')->get();
    if ($toutesEtapes->isEmpty()) {
        return [];
    }

    $idsValides = $personnel->onboarding
        ->where('valide', true)
        ->pluck('id_etape_onboarding')
        ->all();

    return $toutesEtapes->map(fn ($e) => [
        'label' => $e->titre ?? $e->libelle ?? "Étape {$e->id}",
        'fait' => in_array($e->id, $idsValides, true),
    ])->values()->all();
}

    private function compterJoursOuvrables(Carbon $debut, Carbon $fin): float|int
    {
        $d1 = $debut->copy()->startOfDay();
        $d2 = $fin->copy()->startOfDay();

        if ($d1->gt($d2)) {
            return 0;
        }

        $jours = 0;

        foreach (CarbonPeriod::create($d1, $d2) as $jour) {
            // Exclut samedi (6) et dimanche (0)
            if (!$jour->isWeekend()) {
                $jours++;
            }
        }

        return $jours;
    }
}
