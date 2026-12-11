<?php

namespace App\Http\Controllers;

use App\Models\DemandeAbsence;
use App\Models\TypeAbsence;
use App\Models\TypePermission;
use App\Models\Personnel;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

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

        $criteres = [
            ['champ' => 'telephone', 'label' => 'Téléphone'],
            ['champ' => 'email_pro', 'label' => 'E-mail professionnel'],
            ['champ' => 'email', 'label' => 'E-mail personnel'],
            ['champ' => 'adresse', 'label' => 'Adresse postale'],
            ['champ' => 'date_naissance', 'label' => 'Date de naissance'],
            ['champ' => 'cin', 'label' => 'CIN / Passeport'],
            ['champ' => 'numero_cnaps', 'label' => 'Numéro CNaPS'],
            ['champ' => 'rib', 'label' => 'RIB'],
            ['champ' => 'contact_urgence_nom', 'label' => 'Contact d’urgence'],
        ];

        $colonnesTable = Schema::getColumnListing((new Personnel())->getTable());
        $criteresActifs = collect($criteres)
            ->filter(fn ($c) => in_array($c['champ'], $colonnesTable, true))
            ->values()
            ->all();

        $dossiers = $personnels->map(function ($p) use ($criteresActifs) {
            $items = [];
            foreach ($criteresActifs as $c) {
                $val = $p->{$c['champ']};
                $items[] = [
                    'label' => $c['label'],
                    'complet' => !empty(trim((string) $val)),
                ];
            }

            if (empty($items)) {
                $items = [
                    ['label' => 'Identité & état civil', 'complet' => !empty($p->nom) && !empty($p->prenom)],
                    ['label' => 'Affectation poste', 'complet' => !empty($p->id_poste)],
                    ['label' => 'Rattachement hiérarchique', 'complet' => !empty($p->id_chef_hierarchique)],
                ];
            }

            $total = count($items);
            $completes = collect($items)->where('complet', true)->count();
            $manquants = collect($items)->where('complet', false)->pluck('label')->values()->all();
            $pourcentage = $total > 0 ? (int) round(($completes / $total) * 100) : 100;

            return [
                'id' => $p->id,
                'matricule' => $p->matricule ?? null,
                'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
                'poste' => $p->posteActuel?->libelle ?? $p->posteActuel?->nom ?? '—',
                'service' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
                'pourcentage' => $pourcentage,
                'completes' => $completes,
                'total' => $total,
                'est_complet' => $pourcentage === 100,
                'manquants' => $manquants,
            ];
        })->sortBy('pourcentage')->values();

        return Inertia::render('RH/CompletudeDossiers', [
            'dossiers' => $dossiers,
        ]);
    }

    private function evaluerEtapesOnboarding(Personnel $personnel): array
    {
        if (method_exists($personnel, 'onboarding') && $personnel->onboarding) {
            $etapes = method_exists($personnel->onboarding, 'etapes')
                ? $personnel->onboarding->etapes
                : collect();

            if ($etapes->isNotEmpty()) {
                return $etapes->map(fn ($e) => [
                    'label' => $e->libelle,
                    'fait' => (bool) $e->est_termine,
                ])->values()->all();
            }
        }

        return [
            ['label' => 'Création du compte SIRH', 'fait' => true],
            ['label' => 'Affectation poste & service', 'fait' => !empty($personnel->id_poste)],
            ['label' => 'Validation du dossier administratif', 'fait' => !empty($personnel->cin) || !empty($personnel->numero_cnaps)],
            ['label' => 'Remise des équipements & accès', 'fait' => !empty($personnel->email_pro) || !empty($personnel->email)],
        ];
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
