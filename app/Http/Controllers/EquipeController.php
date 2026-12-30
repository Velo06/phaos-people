<?php

namespace App\Http\Controllers;

use App\Models\Personnel;
use App\Models\DemandeAbsence;
use App\Models\TypeAbsence;
use App\Models\TypePermission;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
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

    private function calculerAbsenteismePeriode(
        array $subordonneIds,
        Carbon $debutMois,
        Carbon $finMois,
        ?int $typeAbsenceId = null,
        ?int $typePermissionId = null
    ): array {
        $nbEffectif = count($subordonneIds);
        $joursOuvresMois = $this->compterJoursOuvrables($debutMois, $finMois);
        $joursOuvrablesEquipe = $joursOuvresMois * $nbEffectif;

        if ($nbEffectif === 0 || $joursOuvresMois === 0) {
            return [
                'taux_global' => 0.0,
                'jours_absence_total' => 0.0,
                'jours_ouvrables_equipe' => $joursOuvrablesEquipe,
                'jours_ouvres_mois' => $joursOuvresMois,
                'collaborateurs_concernes' => 0,
                'jours_par_collaborateur' => [],
                'absences' => collect(),
            ];
        }

        $query = DemandeAbsence::with(['typeAbsence', 'typePermission'])
            ->whereIn('id_personnel', $subordonneIds)
            ->whereHas('statut', fn ($q) => $q->whereIn('code', ['VALIDE', 'APPROUVEE', 'ACCEPTEE']))
            ->where('date_debut', '<=', $finMois->toDateString())
            ->where(function ($q) use ($debutMois) {
                $q->where('date_fin', '>=', $debutMois->toDateString())
                    ->orWhere(fn ($sub) => $sub->whereNull('date_fin')->where('date_debut', '>=', $debutMois->toDateString()));
            });

        if (!empty($typeAbsenceId)) {
            $query->where('id_type_absence', $typeAbsenceId);
        }

        if (!empty($typePermissionId)) {
            $query->where('id_type_permission', $typePermissionId);
        }

        $absences = $query->get();

        $joursAbsenceTotal = 0.0;
        $joursParCollaborateur = [];

        foreach ($absences as $abs) {
            $d1 = Carbon::parse($abs->date_debut)->startOfDay()->max($debutMois);
            $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->startOfDay()->min($finMois);

            $jours = $d2->gte($d1) ? $this->compterJoursOuvrables($d1, $d2) : 0;
            if ($jours <= 0) {
                continue;
            }

            $pid = (int) $abs->id_personnel;
            $joursParCollaborateur[$pid] = ($joursParCollaborateur[$pid] ?? 0) + $jours;
            $joursAbsenceTotal += $jours;
        }

        $tauxGlobal = $joursOuvrablesEquipe > 0
            ? round(($joursAbsenceTotal / $joursOuvrablesEquipe) * 100, 1)
            : 0.0;

        return [
            'taux_global' => $tauxGlobal,
            'jours_absence_total' => $joursAbsenceTotal,
            'jours_ouvrables_equipe' => $joursOuvrablesEquipe,
            'jours_ouvres_mois' => $joursOuvresMois,
            'collaborateurs_concernes' => count($joursParCollaborateur),
            'jours_par_collaborateur' => $joursParCollaborateur,
            'absences' => $absences,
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

        $subordonnes = Personnel::with(['posteActuel', 'departement'])
            ->where('id_chef_hierarchique', $idChef)
            ->where('statut', 'actif')
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $subordonneIds = $subordonnes->pluck('id')->map(fn ($id) => (int) $id)->all();
        $effectifEquipe = count($subordonneIds);

        $stats = $this->calculerAbsenteismePeriode(
            $subordonneIds,
            $debutMois,
            $finMois,
            $typeAbsenceId ? (int) $typeAbsenceId : null,
            $typePermissionId ? (int) $typePermissionId : null
        );

        $joursOuvresMois = $stats['jours_ouvres_mois'];
        $joursParCollaborateur = $stats['jours_par_collaborateur'];

        // Répartition par type d'absence sur le mois filtré
        $parType = [];
        foreach ($stats['absences'] as $abs) {
            $d1 = Carbon::parse($abs->date_debut)->startOfDay()->max($debutMois);
            $d2 = Carbon::parse($abs->date_fin ?? $abs->date_debut)->startOfDay()->min($finMois);
            $jours = $d2->gte($d1) ? $this->compterJoursOuvrables($d1, $d2) : 0;

            if ($jours <= 0) {
                continue;
            }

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
                'departement' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
                'service' => $p->departement?->libelle ?? $p->departement?->nom ?? '—',
                'jours_absence' => $joursAbs,
                'jours_ouvrables' => $joursOuvresMois,
                'taux' => $tauxIndividuel,
                'taux_absenteisme' => $tauxIndividuel,
            ];
        })->sortByDesc('taux')->values();

        $repartitionTypes = collect($parType)->map(fn ($jours, $type) => [
            'type' => $type,
            'jours' => $jours,
        ])->values()->all();

        // Série 12 mois pour l'équipe (avec les mêmes filtres type_absence / type_permission)
        $serieMensuelle = [];
        for ($i = 11; $i >= 0; $i--) {
            $mDebut = $debutMois->copy()->subMonths($i)->startOfMonth();
            $mFin = $mDebut->copy()->endOfMonth();

            $statsM = $this->calculerAbsenteismePeriode(
                $subordonneIds,
                $mDebut,
                $mFin,
                $typeAbsenceId ? (int) $typeAbsenceId : null,
                $typePermissionId ? (int) $typePermissionId : null
            );

            $denomM = $statsM['jours_ouvrables_equipe'];
            $joursM = $statsM['jours_absence_total'];

            $serieMensuelle[] = [
                'mois' => $mDebut->format('Y-m'),
                'label' => $mDebut->translatedFormat('M. Y'),
                'jours_absence' => $joursM,
                'taux' => $denomM > 0 ? round(($joursM / $denomM) * 100, 2) : 0.0,
            ];
        }

        $moisLibelle = $debutMois->translatedFormat('F Y');

        return Inertia::render('Equipe/TauxAbsenteisme', [
            'moisSelectionne' => $debutMois->format('Y-m'),
            'moisLibelle' => $moisLibelle,
            'filtres' => [
                'mois' => $debutMois->format('Y-m'),
                'type_absence_id' => $typeAbsenceId ? (string) $typeAbsenceId : '',
                'type_permission_id' => $typePermissionId ? (string) $typePermissionId : '',
            ],
            'typesAbsence' => $typesAbsence,
            'typesPermission' => $typesPermission,
            'resume' => [
                'mois_libelle' => $moisLibelle,
                'taux_global' => $stats['taux_global'],
                'jours_absence_total' => $stats['jours_absence_total'],
                'jours_ouvrables_total' => $stats['jours_ouvrables_equipe'],
                'collaborateurs_absents' => $stats['collaborateurs_concernes'],
            ],
            'synthese' => [
                'taux_global' => $stats['taux_global'],
                'total_jours_absence' => $stats['jours_absence_total'],
                'total_jours_ouvrables' => $stats['jours_ouvrables_equipe'],
                'jours_ouvres_mois' => $joursOuvresMois,
                'effectif' => $effectifEquipe,
            ],
            'repartitionTypes' => $repartitionTypes,
            'collaborateurs' => $detailsCollaborateurs,
            'serieMensuelle' => $serieMensuelle,
        ]);
    }
}
