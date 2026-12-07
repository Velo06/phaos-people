<?php

namespace App\Http\Controllers;

use App\Models\Personnel;
use Carbon\Carbon;
use Inertia\Inertia;

class EquipeController extends Controller
{
    public function mesCollaborateurs()
    {
        $utilisateur = auth()->user(); // App\Models\Utilisateur
        $idChef = (int) $utilisateur->id_personnel;
        $aujourdhui = Carbon::today()->toDateString();
        $annee = Carbon::today()->year;

        $collaborateurs = Personnel::with([
            'posteActuel',
            'departement',
            'soldesConges' => fn ($q) => $q->where('annee', $annee),
            'demandesAbsences' => fn ($q) => $q->with(['typeAbsence', 'statut']),
        ])
            ->where('id_chef_hierarchique', $idChef)
            ->orderBy('nom')
            ->orderBy('prenom')
            ->get()
            ->map(function ($p) use ($aujourdhui) {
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

        return Inertia::render('Equipe/MesCollaborateurs', [
            'collaborateurs' => $collaborateurs,
        ]);
    }
}
