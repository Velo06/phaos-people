<?php

namespace App\Http\Controllers;

use App\Models\DemandeAbsence;
use App\Models\Departement;
use App\Models\TypeAbsence;
use App\Models\TypePermission;
use App\Models\StatutAbsence;
use App\Models\SoldeConge;
use App\Models\Personnel;
use App\Models\CircuitValidation;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use App\Services\ParametresCongesService;

class AbsenceController extends Controller
{
    private const STATUTS_EN_COURS = ['EN_ATTENTE', 'EN_COURS'];
    private const STATUTS_CLOTURES = ['VALIDE', 'REFUSE'];

    public function __construct(private readonly ParametresCongesService $parametresConges)
    {
    }

    public function create()
    {
        $user = auth()->user();
        $anneeCourante = now()->year;
        $params = $this->parametresConges->lire();

        $solde = SoldeConge::where('id_personnel', $user->id_personnel)
            ->where('annee', $anneeCourante)
            ->first();

        $soldeRestant = $solde ? $solde->solde_restant : 0;

        $personnel = Personnel::find($user->id_personnel);
        $eligibilite = $personnel
            ? $this->parametresConges->verifierAncienneteConge($personnel, now())
            : ['eligible' => false, 'date_ouverture' => null, 'mois_requis' => $params['anciennete_minimale_mois']];

        return Inertia::render('Conges/DemandeAbsence', [
            'typesAbsence' => TypeAbsence::all(),
            'typesPermission' => TypePermission::all(),
            'collegues' => Personnel::where('id', '!=', $user->id_personnel)
                ->where('statut', 'actif')
                ->select('id', 'nom', 'prenom')
                ->get(),
            'reglesDelais' => $params['delais_prevenance'],
            'soldeRestant' => $soldeRestant,
            'eligibiliteConge' => $eligibilite,
        ]);
    }

    public function store(Request $request)
{
    $validated = $request->validate([
        'id_type_absence' => 'required|exists:type_absence,id',
        'id_type_permission' => 'nullable|exists:type_permission,id',
        'date_debut' => 'required|date',
        'date_fin' => 'nullable|date|after_or_equal:date_debut',
        'heure_debut' => 'nullable|date_format:H:i',
        'heure_fin' => 'nullable|date_format:H:i|after:heure_debut',
        'id_interim' => 'nullable|exists:personnel,id',
        'passation' => 'nullable|string|max:2000',
        'motif' => 'nullable|string|max:2000',
        'piece_jointe' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:5120',
    ]);

    $utilisateur = auth()->user(); // App\Models\Utilisateur
    $demandeur = Personnel::with('utilisateur.role')->findOrFail($utilisateur->id_personnel);
    $typeAbsence = TypeAbsence::findOrFail((int) $validated['id_type_absence']);

    $debut = Carbon::parse($validated['date_debut'])->startOfDay();
    $fin = !empty($validated['date_fin'])
        ? Carbon::parse($validated['date_fin'])->startOfDay()
        : $debut->copy();

    $joursDemandes = (float) ($debut->diffInDays($fin) + 1);
    $estConge = strtoupper((string) $typeAbsence->code) === 'CONGE';

    // 1. Délai de prévenance (tranches dynamiques du JSON pour CONGE, sinon paramètre sur type_absence)
    if ($estConge) {
        $delaiMinJours = $this->parametresConges->delaiPrevenanceRequis($joursDemandes);
    } else {
        $delaiMinJours = (int) ($typeAbsence->delai_prevenance_jours ?? $typeAbsence->delai_min_jours ?? 2);
    }

    $joursAvantDebut = Carbon::today()->startOfDay()->diffInDays($debut, false);
    $horsDelai = $delaiMinJours > 0 && $joursAvantDebut < $delaiMinJours;

    // 2. Collecte des règles de gestion non respectées (utilisées si aucune étape n'est applicable)
    $motifsRefusAuto = [];

    if ($horsDelai) {
        $motifsRefusAuto[] = "délai de prévenance non respecté (soumise {$joursAvantDebut} jour(s) avant le début au lieu de {$delaiMinJours} jour(s) requis)";
    }

    if ($estConge) {
        $eligibilite = $this->parametresConges->verifierAncienneteConge($demandeur, $debut);
        if (!$eligibilite['eligible']) {
            $dateOuvertureFr = $eligibilite['date_ouverture']
                ? Carbon::parse($eligibilite['date_ouverture'])->format('d/m/Y')
                : 'non définie';
            $motifsRefusAuto[] = "ancienneté insuffisante ({$eligibilite['mois_requis']} mois requis, ouverture des droits le {$dateOuvertureFr})";
        }

        $soldeCheck = SoldeConge::where('id_personnel', $demandeur->id)
            ->where('annee', $debut->year)
            ->first();

        $soldeDisponible = $soldeCheck
            ? ((float) $soldeCheck->solde_acquis + (float) $soldeCheck->reliquat_precedent - (float) $soldeCheck->solde_pris)
            : 0.0;

        if ($joursDemandes > $soldeDisponible) {
            $motifsRefusAuto[] = "solde de congés insuffisant ({$joursDemandes} j demandé(s) pour {$soldeDisponible} j disponible(s))";
        }
    }

    // 3. Recherche de la première étape applicable du circuit ABSENCE
    $premiereEtape = CircuitValidation::prochaineEtapeApplicable('ABSENCE', $demandeur, 0);

    if ($premiereEtape === null) {
        $reglesRespectees = empty($motifsRefusAuto);
        $codeStatut = $reglesRespectees ? 'VALIDE' : 'REFUSE';
        $estAutoValide = $reglesRespectees;

        $commentaireInit = $reglesRespectees
            ? 'Demande auto-validée (aucune étape de validation supérieure applicable et règles de gestion respectées).'
            : 'Demande auto-refusée : ' . implode(' ; ', $motifsRefusAuto) . '.';
    } else {
        $codeStatut = 'EN_ATTENTE';
        $estAutoValide = false;
        $commentaireInit = $horsDelai
            ? "Demande soumise hors délai de prévenance ({$joursAvantDebut} j avant le début au lieu de {$delaiMinJours} j)."
            : null;
    }

    $statutInitial = StatutAbsence::where('code', $codeStatut)->firstOrFail();

    DB::transaction(function () use (
        $request,
        $validated,
        $demandeur,
        $typeAbsence,
        $estConge,
        $debut,
        $fin,
        $joursDemandes,
        $horsDelai,
        $premiereEtape,
        $estAutoValide,
        $statutInitial,
        $commentaireInit
    ) {
        $cheminPj = null;
        if ($request->hasFile('piece_jointe')) {
            $cheminPj = $request->file('piece_jointe')->store('justificatifs_absences', 'public');
        }

        $demande = DemandeAbsence::create([
            'id_personnel' => $demandeur->id,
            'id_type_absence' => $typeAbsence->id,
            'id_type_permission' => $validated['id_type_permission'] ?? null,
            'date_debut' => $debut->toDateString(),
            'date_fin' => $fin->toDateString(),
            'heure_debut' => $validated['heure_debut'] ?? null,
            'heure_fin' => $validated['heure_fin'] ?? null,
            'hors_delai' => $horsDelai,
            'id_interim' => $validated['id_interim'] ?? null,
            'passation' => $validated['passation'] ?? null,
            'id_statut' => $statutInitial->id,
            'etape_circuit_courant' => $premiereEtape?->id,
            'motif' => $validated['motif'] ?? null,
            'piece_jointe' => $cheminPj,
        ]);

        DB::table('historique_statut_demande_absence')->insert([
            'id_demande' => $demande->id,
            'id_statut' => $statutInitial->id,
            'etape_circuit_courant' => $premiereEtape?->id,
            'date_heure' => now(),
            'id_responsable' => $premiereEtape === null ? $demandeur->id : null,
            'commentaire' => $commentaireInit,
        ]);

        if ($estAutoValide && $estConge) {
            $solde = SoldeConge::lockForUpdate()
                ->where('id_personnel', $demandeur->id)
                ->where('annee', $debut->year)
                ->first();

            if ($solde) {
                $solde->increment('solde_pris', $joursDemandes);
            }
        }
    });

    if ($premiereEtape === null) {
        if ($estAutoValide) {
            return redirect()
                ->route('absences.historique')
                ->with('success', 'Votre demande a été validée automatiquement et votre solde a été mis à jour.');
        }

        return redirect()
            ->route('absences.historique')
            ->with('error', $commentaireInit);
    }

    return redirect()
        ->route('absences.en-cours')
        ->with('success', 'Votre demande d\'absence a bien été soumise.');
}

    private function calculerNombreJours(DemandeAbsence $demande): float
    {
        if (!$demande->date_debut) {
            return 0;
        }

        $debut = Carbon::parse($demande->date_debut)->startOfDay();
        $fin = $demande->date_fin
            ? Carbon::parse($demande->date_fin)->startOfDay()
            : $debut->copy();

        if ($fin->lt($debut)) {
            return 0;
        }

        return (float) ($debut->diffInDays($fin) + 1);
    }

    private function formaterDemande(DemandeAbsence $d, ?string $dernierCommentaire = null): array
    {
        return [
            'id' => $d->id,
            'demandeur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
            'type_absence' => $d->typeAbsence?->libelle,
            'type_code' => $d->typeAbsence?->code,
            'type_permission' => $d->typePermission?->libelle,
            'date_debut' => $d->date_debut,
            'date_fin' => $d->date_fin,
            'heure_debut' => $d->heure_debut,
            'heure_fin' => $d->heure_fin,
            'nombre_jours' => $this->calculerNombreJours($d),
            'hors_delai' => (bool) $d->hors_delai,
            'interim' => $d->interim ? trim($d->interim->prenom . ' ' . $d->interim->nom) : null,
            'passation' => $d->passation,
            'motif' => $d->motif,
            'piece_jointe' => $d->piece_jointe,
            'date_heure_demande' => $d->date_heure_demande,
            'statut_code' => $d->statut?->code,
            'statut_libelle' => $d->statut?->libelle,
            'etape_courante' => $d->etapeCourante ? [
                'ordre' => $d->etapeCourante->ordre,
                'libelle' => $d->etapeCourante->libelle,
            ] : null,
            'dernier_commentaire' => $dernierCommentaire,
        ];
    }

    /**
     * 1. Mes demandes d'absence en cours (EN_ATTENTE, EN_COURS)
     */
    public function demandesEnCours()
    {
        $idPersonnel = (int) auth()->user()->id_personnel;

        $demandes = DemandeAbsence::with([
            'personnel',
            'typeAbsence',
            'typePermission',
            'interim',
            'statut',
            'etapeCourante',
        ])
            ->where('id_personnel', $idPersonnel)
            ->whereHas('statut', fn ($q) => $q->whereIn('code', self::STATUTS_EN_COURS))
            ->orderByDesc('date_heure_demande')
            ->get()
            ->map(fn ($d) => $this->formaterDemande($d));

        return Inertia::render('Conges/DemandesEnCours', [
            'demandes' => $demandes,
        ]);
    }

    /**
     * 2. Historique de mes demandes d'absence (VALIDE, REFUSE)
     */
    public function historiqueDemandes()
{
    $idPersonnel = (int) auth()->user()->id_personnel;

    $collection = DemandeAbsence::with([
        'personnel',
        'typeAbsence',
        'typePermission',
        'interim',
        'statut',
        'etapeCourante',
    ])
        ->where('id_personnel', $idPersonnel)
        ->whereHas('statut', fn ($q) => $q->whereIn('code', self::STATUTS_CLOTURES))
        ->orderByDesc('date_heure_demande')
        ->get();

    // Récupérer le dernier commentaire enregistré dans l'historique par demande
    $ids = $collection->pluck('id')->all();
    $commentairesParDemande = [];

    if (!empty($ids)) {
        $lignesHistorique = DB::table('historique_statut_demande_absence')
            ->whereIn('id_demande', $ids)
            ->orderBy('id')
            ->get();

        foreach ($lignesHistorique as $ligne) {
            $commentairesParDemande[$ligne->id_demande] = $ligne->commentaire;
        }
    }

    $demandes = $collection->map(
        fn ($d) => $this->formaterDemande($d, $commentairesParDemande[$d->id] ?? null)
    );

    $interims = $demandes
        ->pluck('interim')
        ->filter(fn ($v) => is_string($v) && trim($v) !== '')
        ->map(fn ($v) => trim($v))
        ->unique()
        ->sort()
        ->values();

    return Inertia::render('Conges/HistoriqueDemandes', [
        'demandes' => $demandes,
        'interims' => $interims,
    ]);
}

    /**
     * 3. Demandes VALIDÉES dont l'utilisateur connecté est l'intérimaire
     */
    public function mesInterims()
{
    $idPersonnel = (int) auth()->user()->id_personnel;

    $demandes = DemandeAbsence::with([
        'personnel',
        'typeAbsence',
        'typePermission',
        'interim',
        'statut',
    ])
        ->where('id_interim', $idPersonnel)
        ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
        ->orderByDesc('date_debut')
        ->get()
        ->map(fn ($d) => $this->formaterDemande($d));

    $collaborateurs = $demandes
        ->pluck('demandeur')
        ->filter(fn ($v) => is_string($v) && trim($v) !== '')
        ->map(fn ($v) => trim($v))
        ->unique()
        ->sort()
        ->values();

    return Inertia::render('Conges/MesInterims', [
        'demandes' => $demandes,
        'collaborateurs' => $collaborateurs,
    ]);
}

    public function calendrierAbsences(Request $request)
    {
        $utilisateur = auth()->user(); // App\Models\Utilisateur
        $idPersonnel = (int) $utilisateur->id_personnel;
        $aujourdhui = Carbon::today()->toDateString();

        // Mois ciblé (ex. "2026-12"), par défaut le mois courant
        $moisParam = $request->input('mois', Carbon::today()->format('Y-m'));
        try {
            $dateMois = Carbon::createFromFormat('Y-m', $moisParam)->startOfMonth();
        } catch (\Exception $e) {
            $dateMois = Carbon::today()->startOfMonth();
        }

        $codesStatuts = ['EN_ATTENTE', 'EN_COURS', 'VALIDE'];

        $absences = DemandeAbsence::with([
            'personnel.departement',
            'typeAbsence',
            'typePermission',
            'interim',
            'statut',
        ])
            ->whereHas('statut', fn ($q) => $q->whereIn('code', $codesStatuts))
            ->where(function ($q) use ($aujourdhui) {
                $q->where('date_fin', '>=', $aujourdhui)
                    ->orWhere(function ($sub) use ($aujourdhui) {
                        $sub->whereNull('date_fin')->where('date_debut', '>=', $aujourdhui);
                    });
            })
            ->orderBy('date_debut')
            ->get()
            ->map(function ($d) use ($idPersonnel) {
                $dateDebut = Carbon::parse($d->date_debut)->toDateString();
                $dateFin = Carbon::parse($d->date_fin ?? $d->date_debut)->toDateString();
                $departement = $d->personnel?->departement;

                return [
                    'id' => $d->id,
                    'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                    'id_personnel' => (int) $d->id_personnel,
                    'departement_id' => $departement?->id ? (int) $departement->id : null,
                    'departement' => $departement?->libelle ?? 'Non rattaché',
                    'est_moi' => (int) $d->id_personnel === $idPersonnel,
                    'est_mon_interim' => (int) $d->id_interim === $idPersonnel,
                    'interim' => $d->interim ? trim($d->interim->prenom . ' ' . $d->interim->nom) : null,
                    'type_absence' => $d->typeAbsence?->libelle,
                    'type_permission' => $d->typePermission?->libelle,
                    'date_debut' => $dateDebut,
                    'date_fin' => $dateFin,
                    'heure_debut' => $d->heure_debut,
                    'heure_fin' => $d->heure_fin,
                    'passation' => $d->passation,
                    'statut_code' => $d->statut?->code ?? 'EN_ATTENTE',
                    'statut_libelle' => $d->statut?->libelle ?? 'En attente',
                ];
            });

        $departements = Departement::orderBy('libelle')
            ->get(['id', 'libelle'])
            ->map(fn ($dep) => [
                'id' => (int) $dep->id,
                'libelle' => $dep->libelle,
            ]);

        $statuts = StatutAbsence::whereIn('code', $codesStatuts)
            ->orderBy('id')
            ->get(['code', 'libelle']);

        return Inertia::render('Conges/CalendrierAbsences', [
            'absences' => $absences,
            'departements' => $departements,
            'statuts' => $statuts,
            'moisCourant' => $dateMois->format('Y-m'),
            'aujourdhui' => $aujourdhui,
        ]);
    }
}
