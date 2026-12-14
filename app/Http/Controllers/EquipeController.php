<?php

namespace App\Http\Controllers;

use App\Models\Personnel;
use App\Models\DemandeAbsence;
use App\Models\TypeAbsence;
use App\Models\TypePermission;
use Carbon\Carbon;
use Inertia\Inertia;
use Illuminate\Http\Request;

class EquipeController extends Controller
{
    public function mesCollaborateurs()
{
    $utilisateur = auth()->user(); // App\Models\Utilisateur
    $idChef = (int) $utilisateur->id_personnel;
    $aujourdhui = Carbon::today()->toDateString();
    $annee = Carbon::today()->year;

    $personnels = Personnel::with([
        'posteActuel',
        'departement',
        'soldesConges' => fn ($q) => $q->where('annee', $annee),
        'demandesAbsences' => fn ($q) => $q->with(['typeAbsence', 'statut']),
    ])
        ->where('id_chef_hierarchique', $idChef)
        ->orderBy('nom')
        ->orderBy('prenom')
        ->get();

    $collaborateurs = $personnels->map(function ($p) use ($aujourdhui) {
        // Vérifier si le collaborateur est en absence validée aujourd'hui
        $absenceEnCoursAujourdHui = $p->demandesAbsences->first(function ($d) use ($aujourdhui) {
            return $d->statut?->code === 'VALIDE'
                && $d->date_debut <= $aujourdhui
                && ($d->date_fin ?? $d->date_debut) >= $aujourdhui;
        });

        $nbDemandesEnAttente = $p->demandesAbsences->filter(
            fn ($d) => in_array($d->statut?->code, ['EN_ATTENTE', 'EN_COURS'], true)
        )->count();

        $soldeAnnee = $p->soldesConges->first();
        $soldeRestant = $soldeAnnee
            ? ((float) $soldeAnnee->solde_acquis + (float) $soldeAnnee->reliquat_precedent - (float) $soldeAnnee->solde_pris)
            : null;

        return [
            'id' => $p->id,
            'matricule' => $p->matricule ?? null,
            'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
            'email' => $p->email_pro ?? null,
            'telephone' => $p->contact_pro ?? null,
            'poste' => $p->posteActuel?->libelle ?? $p->poste?->nom ?? '—',
            'service' => $p->departement?->libelle ?? $p->service?->nom ?? '—',
            'est_absent_aujourdhui' => (bool) $absenceEnCoursAujourdHui,
            'absence_actuelle' => $absenceEnCoursAujourdHui ? [
                'type' => $absenceEnCoursAujourdHui->typeAbsence?->libelle,
                'date_fin' => $absenceEnCoursAujourdHui->date_fin ?? $absenceEnCoursAujourdHui->date_debut,
            ] : null,
            'solde_restant' => $soldeRestant,
            'nb_demandes_en_attente' => $nbDemandesEnAttente,
        ];
    });

    $departements = $collaborateurs
        ->pluck('service')
        ->filter(fn ($v) => $v && $v !== '—')
        ->unique()
        ->sort()
        ->values();

    $postes = $collaborateurs
        ->pluck('poste')
        ->filter(fn ($v) => $v && $v !== '—')
        ->unique()
        ->sort()
        ->values();

    return Inertia::render('Equipe/MesCollaborateurs', [
        'collaborateurs' => $collaborateurs,
        'departements' => $departements,
        'postes' => $postes,
    ]);
}

    /**
     * Détail Suivi Onboarding de l'équipe (hors dashboard)
     */
    public function suiviOnboarding()
    {
        $idChef = (int) auth()->user()->id_personnel;

        $subordonnes = Personnel::with(['posteActuel', 'departement'])
            ->where('id_chef_hierarchique', $idChef)
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $collaborateurs = $subordonnes->map(function ($p) {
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
                'date_embauche' => $p->date_embauche ?? $p->date_entree ?? null,
                'statut' => $pourcentage >= 100 ? 'TERMINE' : ($pourcentage > 0 ? 'EN_COURS' : 'NON_DEMARRE'),
                'pourcentage' => $pourcentage,
                'etapes_faites' => $faites,
                'etapes_total' => $total,
                'etapes' => $etapes,
            ];
        });

        return Inertia::render('Equipe/SuiviOnboarding', [
            'collaborateurs' => $collaborateurs,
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
            ['label' => 'Remise des équipements & accès', 'fait' => !empty($personnel->email)],
        ];
    }

    /**
     * Détail Taux d'Absentéisme de l'équipe (hors dashboard)
     */
    public function tauxAbsenteisme(Request $request)
{
    $idChef = (int) auth()->user()->id_personnel;
    $moisParam = $request->input('mois', Carbon::today()->format('Y-m'));
    $typeAbsenceId = $request->input('type_absence_id');
    $typePermissionId = $request->input('type_permission_id');

    try {
        $debutMois = Carbon::createFromFormat('Y-m', $moisParam)->startOfMonth();
    } catch (\Exception $e) {
        $debutMois = Carbon::today()->startOfMonth();
    }
    $finMois = $debutMois->copy()->endOfMonth();

    // Référentiels pour les filtres
    $typesAbsence = TypeAbsence::orderBy('libelle')->get(['id', 'code', 'libelle']);
    $typesPermission = class_exists(TypePermission::class)
        ? TypePermission::orderBy('libelle')->get(['id', 'code', 'libelle'])
        : collect();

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

    // Calcul des jours ouvrés du mois (Lun -> Ven)
    $joursOuvresMois = 0;
    $cursor = $debutMois->copy();
    while ($cursor->lte($finMois)) {
        if ($cursor->isWeekday()) {
            $joursOuvresMois++;
        }
        $cursor->addDay();
    }

    $subordonnes = Personnel::with(['posteActuel', 'departement'])
        ->where('id_chef_hierarchique', $idChef)
        ->orderBy('nom')
        ->orderBy('prenom')
        ->get();

    $subordonneIds = $subordonnes->pluck('id')->map(fn ($id) => (int) $id)->all();

    $absencesValidees = collect();
    if (!empty($subordonneIds)) {
        $queryAbsences = DemandeAbsence::with(['typeAbsence', 'typePermission'])
            ->whereIn('id_personnel', $subordonneIds)
            ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
            ->where('date_debut', '<=', $finMois->toDateString())
            ->where(function ($q) use ($debutMois) {
                $q->where('date_fin', '>=', $debutMois->toDateString())
                  ->orWhere(fn ($sub) => $sub->whereNull('date_fin')->where('date_debut', '>=', $debutMois->toDateString()));
            });

        if (!empty($typeAbsenceId)) {
            $queryAbsences->where('id_type_absence', (int) $typeAbsenceId);
        }

        if (!empty($typePermissionId)) {
            $queryAbsences->where('id_type_permission', (int) $typePermissionId);
        }

        $absencesValidees = $queryAbsences->get();
    }

    // Regroupement par type d'absence et par collaborateur
    $parType = [];
    $joursParCollaborateur = [];

    foreach ($absencesValidees as $abs) {
        $d1 = Carbon::parse($abs->date_debut)->startOfDay()->max($debutMois);
        $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->startOfDay()->min($finMois);

        $jours = 0;
        $c = $d1->copy();
        while ($c->lte($d2)) {
            if ($c->isWeekday()) {
                $jours++;
            }
            $c->addDay();
        }

        if ($jours <= 0) {
            continue;
        }

        $pid = (int) $abs->id_personnel;
        $joursParCollaborateur[$pid] = ($joursParCollaborateur[$pid] ?? 0) + $jours;

        $libelleType = $abs->typeAbsence?->libelle ?? 'Autre';
        if ($estPermission && $abs->typePermission?->libelle) {
            $libelleType .= ' (' . $abs->typePermission->libelle . ')';
        }
        $parType[$libelleType] = ($parType[$libelleType] ?? 0) + $jours;
    }

    $detailsCollaborateurs = $subordonnes->map(function ($p) use ($joursParCollaborateur, $joursOuvresMois) {
        $joursAbs = (float) ($joursParCollaborateur[(int) $p->id] ?? 0);
        $tauxIndividuel = $joursOuvresMois > 0
            ? round(($joursAbs / $joursOuvresMois) * 100, 1)
            : 0.0;

        return [
            'id' => $p->id,
            'matricule' => $p->matricule ?? null,
            'nom_complet' => trim(($p->prenom ?? '') . ' ' . ($p->nom ?? '')),
            'poste' => $p->posteActuel?->libelle ?? $p->posteActuel?->nom ?? '—',
            'service' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
            'jours_absence' => $joursAbs,
            'jours_ouvrables' => $joursOuvresMois,
            'taux_absenteisme' => $tauxIndividuel,
        ];
    })->sortByDesc('taux_absenteisme')->values();

    $totalJoursAbsence = $detailsCollaborateurs->sum('jours_absence');
    $totalJoursOuvrables = $joursOuvresMois * $subordonnes->count();
    $tauxGlobal = $totalJoursOuvrables > 0
        ? round(($totalJoursAbsence / $totalJoursOuvrables) * 100, 1)
        : 0.0;

    $repartitionTypes = collect($parType)->map(fn ($jours, $type) => [
        'type' => $type,
        'jours' => $jours,
    ])->values()->all();

    return Inertia::render('Equipe/TauxAbsenteisme', [
        'moisSelectionne' => $debutMois->format('Y-m'),
        'moisLibelle' => $debutMois->translatedFormat('F Y'),
        'filtres' => [
            'mois' => $debutMois->format('Y-m'),
            'type_absence_id' => $typeAbsenceId ? (string) $typeAbsenceId : '',
            'type_permission_id' => $typePermissionId ? (string) $typePermissionId : '',
        ],
        'typesAbsence' => $typesAbsence,
        'typesPermission' => $typesPermission,
        'synthese' => [
            'taux_global' => $tauxGlobal,
            'total_jours_absence' => $totalJoursAbsence,
            'total_jours_ouvrables' => $totalJoursOuvrables,
            'jours_ouvres_mois' => $joursOuvresMois,
            'effectif' => $subordonnes->count(),
        ],
        'repartitionTypes' => $repartitionTypes,
        'collaborateurs' => $detailsCollaborateurs,
    ]);
}
}
