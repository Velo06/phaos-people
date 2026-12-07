<?php

namespace App\Http\Controllers;

use App\Models\DemandeAbsence;
use App\Models\Personnel;
use Carbon\Carbon;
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
        $moisParam = $request->input('mois', Carbon::today()->format('Y-m'));
        $serviceFiltre = $request->input('service', '');

        try {
            $debutMois = Carbon::createFromFormat('Y-m', $moisParam)->startOfMonth();
        } catch (\Exception $e) {
            $debutMois = Carbon::today()->startOfMonth();
        }
        $finMois = $debutMois->copy()->endOfMonth();

        $joursOuvresMois = 0;
        $cursor = $debutMois->copy();
        while ($cursor->lte($finMois)) {
            if ($cursor->isWeekday()) {
                $joursOuvresMois++;
            }
            $cursor->addDay();
        }

        $personnels = Personnel::with(['posteActuel', 'departement'])
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get();

        $servicesDisponibles = $personnels
            ->map(fn ($p) => $p->service?->libelle ?? $p->service?->nom)
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        if ($serviceFiltre !== '') {
            $personnels = $personnels->filter(function ($p) use ($serviceFiltre) {
                $libelle = $p->service?->libelle ?? $p->service?->nom ?? '';
                return $libelle === $serviceFiltre;
            })->values();
        }

        $ids = $personnels->pluck('id')->map(fn ($id) => (int) $id)->all();

        $absencesValidees = !empty($ids)
            ? DemandeAbsence::with(['typeAbsence'])
                ->whereIn('id_personnel', $ids)
                ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
                ->where('date_debut', '<=', $finMois->toDateString())
                ->where(function ($q) use ($debutMois) {
                    $q->where('date_fin', '>=', $debutMois->toDateString())
                      ->orWhere(fn ($sub) => $sub->whereNull('date_fin')->where('date_debut', '>=', $debutMois->toDateString()));
                })
                ->get()
            : collect();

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
            $parType[$libelleType] = ($parType[$libelleType] ?? 0) + $jours;
        }

        $detailsCollaborateurs = $personnels->map(function ($p) use ($joursParCollaborateur, $joursOuvresMois) {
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
        $totalJoursOuvrables = $joursOuvresMois * $personnels->count();
        $tauxGlobal = $totalJoursOuvrables > 0
            ? round(($totalJoursAbsence / $totalJoursOuvrables) * 100, 1)
            : 0.0;

        $repartitionTypes = collect($parType)->map(fn ($jours, $type) => [
            'type' => $type,
            'jours' => $jours,
        ])->values()->all();

        return Inertia::render('RH/TauxAbsenteisme', [
            'moisSelectionne' => $debutMois->format('Y-m'),
            'moisLibelle' => $debutMois->translatedFormat('F Y'),
            'serviceSelectionne' => $serviceFiltre,
            'servicesDisponibles' => $servicesDisponibles,
            'synthese' => [
                'taux_global' => $tauxGlobal,
                'total_jours_absence' => $totalJoursAbsence,
                'total_jours_ouvrables' => $totalJoursOuvrables,
                'jours_ouvres_mois' => $joursOuvresMois,
                'effectif' => $personnels->count(),
            ],
            'repartitionTypes' => $repartitionTypes,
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
}
