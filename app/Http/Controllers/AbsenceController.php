<?php

namespace App\Http\Controllers;

use App\Models\DemandeAbsence;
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

class AbsenceController extends Controller
{
    private const STATUTS_EN_COURS = ['EN_ATTENTE', 'EN_COURS'];
    private const STATUTS_CLOTURES = ['VALIDE', 'REFUSE'];

    public function create()
    {
        $user = auth()->user();
        $anneeCourante = now()->year;

        // Récupérer ou initialiser le solde de l'année en cours
        $solde = SoldeConge::where('id_personnel', $user->id_personnel)
            ->where('annee', $anneeCourante)
            ->first();

        $soldeRestant = $solde ? $solde->solde_restant : 0;

        return Inertia::render('Conges/DemandeAbsence', [
            'typesAbsence' => TypeAbsence::all(),
            'typesPermission' => TypePermission::all(),
            'collegues' => Personnel::where('id', '!=', $user->id_personnel)
                ->where('statut', 'actif')
                ->select('id', 'nom', 'prenom')
                ->get(),
            'reglesDelais' => config('conges.delais_prevenance'),
            'soldeRestant' => $soldeRestant,
        ]);
    }

    public function store(Request $request)
    {
        $user = auth()->user();
        $demandeur = Personnel::with('utilisateur.role')->findOrFail($user->id_personnel);
        $typeAbsence = TypeAbsence::findOrFail($request->id_type_absence);
        $typePermission = $request->id_type_permission
            ? TypePermission::find($request->id_type_permission)
            : null;
        $roleIdDemandeur = (int) ($user->id_role ?? $user->role?->id);
        $premiereEtape = CircuitValidation::prochaineEtapeApplicable('ABSENCE', $demandeur, 0);
        $estAutoValidee = $premiereEtape === null;
        while ($premiereEtape && (int) $premiereEtape->id_role_responsable === (int) $user->id_role) {
            $premiereEtape = $premiereEtape->etapeSuivante();
        }
        $statutInitial = StatutAbsence::where('code', $estAutoValidee ? 'VALIDE' : 'EN_ATTENTE')->firstOrFail();

        // 1. Construction dynamique des règles de validation
        $rules = [
            'id_type_absence' => 'required|exists:type_absence,id',
            'id_interim' => 'nullable|exists:personnel,id',
            'passation' => 'nullable|string|max:255',
        ];

        if ($typePermission?->code === 'BANQUE_HEURE') {
            $rules['date_debut'] = 'required|date';
            $rules['date_fin'] = 'nullable|date|after_or_equal:date_debut';
        } else {
            $rules['date_debut'] = 'required|date';
            $rules['date_fin'] = 'required|date|after_or_equal:date_debut';
        }

        if ($typeAbsence->code === 'CONGE') {
            $rules['motif'] = 'nullable|string';
            $rules['piece_jointe'] = 'nullable|file|mimes:pdf,jpg,jpeg,png|max:5120';
        } elseif ($typeAbsence->code === 'PERMISSION') {
            $rules['id_type_permission'] = 'required|exists:type_permission,id';
            $rules['motif'] = 'required|string|min:5';
            $rules['piece_jointe'] = 'required|file|mimes:pdf,jpg,jpeg,png|max:5120';

            if ($typePermission?->code === 'BANQUE_HEURE') {
                $rules['heure_debut'] = 'required|date_format:H:i';
                $rules['heure_fin'] = 'required|date_format:H:i|after:heure_debut';
            }
        } elseif ($typeAbsence->code === 'REGULARISATION') {
            $rules['id_type_permission'] = 'nullable|exists:type_permission,id';
            $rules['motif'] = 'required|string|min:5';
            $rules['piece_jointe'] = 'required|file|mimes:pdf,jpg,jpeg,png|max:5120';
            $rules['id_interim'] = 'required|exists:personnel,id';
        }

        $validated = $request->validate($rules);

        // 2. Calcul de la durée et détection d'un éventuel dépassement de délai (non bloquant)
        $debut = Carbon::parse($validated['date_debut']);
        $fin = Carbon::parse($validated['date_fin'] ?? $validated['date_debut']);
        $nbJours = $debut->diffInDays($fin) + 1;
        $horsDelai = false;

        if ($typeAbsence->code === 'CONGE') {
            $joursAvantDepart = Carbon::today()->diffInDays($debut, false);
            $regles = config('conges.delais_prevenance') ?? [];

            foreach ($regles as $regle) {
                if ($nbJours <= $regle['max_jours']) {
                    if ($joursAvantDepart < $regle['preavis_jours']) {
                        $horsDelai = true;
                    }
                    break;
                }
            }
        }

        // 3. Enregistrement transactionnel
        DB::transaction(function () use (
            $request,
            $validated,
            $debut,
            $fin,
            $horsDelai,
            $premiereEtape,
            $estAutoValidee,
            $statutInitial,
            $user
        ) {
            $cheminPj = null;
            if ($request->hasFile('piece_jointe')) {
                $cheminPj = $request->file('piece_jointe')->store('justificatifs_absences', 'public');
            }

            $demande = DemandeAbsence::create([
                'id_personnel' => $user->id_personnel,
                'id_type_absence' => $validated['id_type_absence'],
                'id_type_permission' => $validated['id_type_permission'] ?? null,
                'date_debut' => $debut->toDateString(),
                'date_fin' => $fin->toDateString(),
                'heure_debut' => $validated['heure_debut'] ?? null,
                'heure_fin' => $validated['heure_fin'] ?? null,
                'hors_delai' => $horsDelai,
                'id_interim' => $validated['id_interim'] ?? null,
                'passation' => $validated['passation'] ?? null,
                'id_statut' => $statutInitial->id,
                'etape_circuit_courant' => $premiereEtape?->id, // null si auto-validée (Option A)
                'motif' => $validated['motif'] ?? null,
                'piece_jointe' => $cheminPj,
            ]);

            $commentaireInit = $estAutoValidee
                ? 'Demande validée automatiquement (aucune étape de validation supérieure applicable).'
                : ($horsDelai ? 'Demande soumise hors délai de prévenance (en retard)' : null);

            DB::table('historique_statut_demande_absence')->insert([
                'id_demande' => $demande->id,
                'id_statut' => $statutInitial->id,
                'etape_circuit_courant' => $premiereEtape?->id,
                'date_heure' => now(),
                'id_responsable' => $estAutoValidee ? $user->id_personnel : null,
                'commentaire' => $commentaireInit,
            ]);

            // Si auto-validée et type = CONGE -> déduire immédiatement le solde de congés
            if ($estAutoValidee) {
                $demande->loadMissing('typeAbsence');
                if ($demande->typeAbsence?->code === 'CONGE') {
                    $joursADeduire = (float) ($debut->copy()->startOfDay()->diffInDays($fin->copy()->startOfDay()) + 1);
                    $solde = SoldeConge::lockForUpdate()
                        ->where('id_personnel', $demande->id_personnel)
                        ->where('annee', $debut->year)
                        ->first();

                    if ($solde) {
                        $solde->increment('solde_pris', $joursADeduire);
                    }
                }
            }
        });

        $message = $horsDelai
            ? 'Votre demande d’absence a été enregistrée et transmise au supérieur avec la mention « En retard » (délai dépassé).'
            : 'Votre demande d’absence a été enregistrée et transmise pour validation.';

        return back()->with('success', $message);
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

        return Inertia::render('Conges/HistoriqueDemandes', [
            'demandes' => $demandes,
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

        return Inertia::render('Conges/MesInterims', [
            'demandes' => $demandes,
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

        $absences = DemandeAbsence::with([
            'personnel',
            'typeAbsence',
            'typePermission',
            'interim',
            'statut',
        ])
            ->whereHas('statut', fn ($q) => $q->where('code', 'VALIDE'))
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

                return [
                    'id' => $d->id,
                    'collaborateur' => trim(($d->personnel?->prenom ?? '') . ' ' . ($d->personnel?->nom ?? '')),
                    'id_personnel' => (int) $d->id_personnel,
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
                ];
            });

        return Inertia::render('Conges/CalendrierAbsences', [
            'absences' => $absences,
            'moisCourant' => $dateMois->format('Y-m'),
            'aujourdhui' => $aujourdhui,
        ]);
    }
}
