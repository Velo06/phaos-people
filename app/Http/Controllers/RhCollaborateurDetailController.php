<?php

namespace App\Http\Controllers;

use App\Models\Personnel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class RhCollaborateurDetailController extends Controller
{
    public function show(int $id)
    {
        $relations = [
            'poste_actuel',
            'departement',
            'chef_hierarchique',
            'situation_matrimoniale',
            'contacts_urgence',
            'historique_contrats.type_contrat',
            'historique_postes.poste',
            'diplomes.diplome',
            'diplomes.filiere',
            'competences.competence',
            'langues.langue',
        ];

        $relationsExistantes = collect($relations)
            ->filter(fn ($rel) => method_exists(Personnel::class, explode('.', $rel)[0]))
            ->values()
            ->all();

        $collaborateur = Personnel::with($relationsExistantes)->findOrFail($id);

        return Inertia::render('RH/CollaborateurDetail', [
            'personnel' => $collaborateur,
            'postesDisponibles' => class_exists(\App\Models\Poste::class)
                ? \App\Models\Poste::orderBy('libelle')->get(['id', 'libelle'])
                : [],
            'departementsDisponibles' => class_exists(\App\Models\Departement::class)
                ? \App\Models\Departement::orderBy('libelle')->get(['id', 'libelle'])
                : [],
            'managersDisponibles' => Personnel::where('id', '!=', $collaborateur->id)
                ->orderBy('nom')
                ->orderBy('prenom')
                ->get(['id', 'nom', 'prenom', 'matricule']),
            'situationsMatrimoniales' => class_exists(\App\Models\SituationMatrimoniale::class)
                ? \App\Models\SituationMatrimoniale::orderBy('libelle')->get(['id', 'libelle'])
                : [],
            'referentiels' => [
                'diplomes' => class_exists(\App\Models\Diplome::class)
                    ? \App\Models\Diplome::orderBy('libelle')->get(['id', 'libelle'])
                    : [],
                'filieres' => class_exists(\App\Models\Filiere::class)
                    ? \App\Models\Filiere::orderBy('libelle')->get(['id', 'libelle'])
                    : [],
                'competences' => class_exists(\App\Models\Competence::class)
                    ? \App\Models\Competence::orderBy('descri')->get(['id', 'descri'])
                    : [],
                'langues' => class_exists(\App\Models\Langue::class)
                    ? \App\Models\Langue::orderBy('libelle')->get(['id', 'libelle'])
                    : [],
            ],
        ]);
    }

    public function updateIdentite(Request $request, int $id)
    {
        $personnel = Personnel::findOrFail($id);

        $validated = $request->validate([
            'nom' => 'required|string|max:150',
            'prenom' => 'required|string|max:150',
            'sexe' => 'nullable|in:M,F',
            'date_naissance' => 'nullable|date',
            'lieu_naissance' => 'nullable|string|max:150',
            'id_situation_matrimoniale' => 'nullable|integer',
            'nbr_pers_charge' => 'nullable|integer|min:0',
            'cin' => 'nullable|string|max:100',
            'faite_a' => 'nullable|string|max:150',
            'faite_le' => 'nullable|date',
        ]);

        $this->appliquerChampsExistants($personnel, $validated);
        $personnel->save();

        return back()->with('success', 'Informations d\'identité mises à jour.');
    }

    public function updateContacts(Request $request, int $id)
    {
        $personnel = Personnel::findOrFail($id);

        $validated = $request->validate([
            'contact' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:150',
            'contact_pro' => 'nullable|string|max:50',
            'email_pro' => 'nullable|email|max:150',
            'adresse_principale' => 'nullable|string|max:500',
            'adresse_secondaire' => 'nullable|string|max:500',
            'contacts_urgence' => 'nullable|array',
            'contacts_urgence.*.id' => 'nullable|integer',
            'contacts_urgence.*.nom' => 'required|string|max:150',
            'contacts_urgence.*.relation' => 'nullable|string|max:100',
            'contacts_urgence.*.contact' => 'required|string|max:50',
        ]);

        DB::transaction(function () use ($personnel, $validated) {
            $this->appliquerChampsExistants($personnel, $validated);
            $personnel->save();

            if (isset($validated['contacts_urgence']) && method_exists($personnel, 'contacts_urgence')) {
                $rel = $personnel->contacts_urgence();
                $idsConserves = [];

                foreach ($validated['contacts_urgence'] as $cu) {
                    $payload = [
                        'nom' => $cu['nom'],
                        'relation' => $cu['relation'] ?? '',
                        'contact' => $cu['contact'],
                    ];

                    if (!empty($cu['id'])) {
                        $modele = $rel->where('id', $cu['id'])->first();
                        if ($modele) {
                            $modele->update($payload);
                            $idsConserves[] = $modele->id;
                        }
                    } else {
                        $cree = $rel->create($payload);
                        $idsConserves[] = $cree->id;
                    }
                }

                $rel->whereNotIn('id', $idsConserves)->delete();
            }
        });

        return back()->with('success', 'Coordonnées et contacts d\'urgence mis à jour.');
    }

    public function updateCarriere(Request $request, int $id)
    {
        $personnel = Personnel::findOrFail($id);

        $validated = $request->validate([
            'matricule' => 'nullable|string|max:100',
            'id_poste_actuel' => 'nullable|integer',
            'id_departement' => 'nullable|integer',
            'id_chef_hierarchique' => 'nullable|integer|not_in:' . $personnel->id,
            'date_entree' => 'nullable|date',
            'statut' => 'nullable|string|max:50',
        ]);

        $this->appliquerChampsExistants($personnel, $validated);
        $personnel->save();

        return back()->with('success', 'Affectation actuelle mise à jour.');
    }

    public function updateQualifications(Request $request, int $id)
    {
        $personnel = Personnel::findOrFail($id);

        $validated = $request->validate([
            'diplomes' => 'nullable|array',
            'diplomes.*.id' => 'nullable|integer',
            'diplomes.*.id_diplome' => 'nullable|integer',
            'diplomes.*.id_filiere' => 'nullable|integer',
            'diplomes.*.etablissement' => 'required|string|max:200',
            'diplomes.*.annee' => 'required|string|max:20',

            'competences' => 'nullable|array',
            'competences.*.id' => 'nullable|integer',
            'competences.*.id_competence' => 'nullable|integer',
            'competences.*.niveau' => 'required|integer|min:1|max:5',

            'langues' => 'nullable|array',
            'langues.*.id' => 'nullable|integer',
            'langues.*.id_langue' => 'nullable|integer',
            'langues.*.niveau' => 'required|integer|min:1|max:5',
        ]);

        DB::transaction(function () use ($personnel, $validated) {
            // Diplômes : ajout / modification / suppression
            if (isset($validated['diplomes']) && method_exists($personnel, 'diplomes')) {
                $rel = $personnel->diplomes();
                $idsConserves = [];

                foreach ($validated['diplomes'] as $d) {
                    $payload = array_filter([
                        'id_diplome' => $d['id_diplome'] ?? null,
                        'id_filiere' => $d['id_filiere'] ?? null,
                        'etablissement' => $d['etablissement'],
                        'annee' => $d['annee'],
                    ], fn ($v) => $v !== null && $v !== '');

                    if (!empty($d['id'])) {
                        $modele = $rel->where('id', $d['id'])->first();
                        if ($modele) {
                            $modele->update($payload);
                            $idsConserves[] = $modele->id;
                        }
                    } else {
                        $cree = $rel->create($payload);
                        $idsConserves[] = $cree->id;
                    }
                }

                $rel->whereNotIn('id', $idsConserves)->delete();
            }

            // Compétences : ajout / modification / suppression
            if (isset($validated['competences']) && method_exists($personnel, 'competences')) {
                $rel = $personnel->competences();
                $idsConserves = [];

                foreach ($validated['competences'] as $c) {
                    $payload = array_filter([
                        'id_competence' => $c['id_competence'] ?? null,
                        'niveau' => (int) $c['niveau'],
                    ], fn ($v) => $v !== null && $v !== '');

                    if (!empty($c['id'])) {
                        $modele = $rel->where('id', $c['id'])->first();
                        if ($modele) {
                            $modele->update($payload);
                            $idsConserves[] = $modele->id;
                        }
                    } else {
                        $cree = $rel->create($payload);
                        $idsConserves[] = $cree->id;
                    }
                }

                $rel->whereNotIn('id', $idsConserves)->delete();
            }

            // Langues : ajout / modification / suppression
            if (isset($validated['langues']) && method_exists($personnel, 'langues')) {
                $rel = $personnel->langues();
                $idsConserves = [];

                foreach ($validated['langues'] as $l) {
                    $payload = array_filter([
                        'id_langue' => $l['id_langue'] ?? null,
                        'niveau' => (int) $l['niveau'],
                    ], fn ($v) => $v !== null && $v !== '');

                    if (!empty($l['id'])) {
                        $modele = $rel->where('id', $l['id'])->first();
                        if ($modele) {
                            $modele->update($payload);
                            $idsConserves[] = $modele->id;
                        }
                    } else {
                        $cree = $rel->create($payload);
                        $idsConserves[] = $cree->id;
                    }
                }

                $rel->whereNotIn('id', $idsConserves)->delete();
            }
        });

        return back()->with('success', 'Diplômes, compétences et langues mis à jour.');
    }

    private function appliquerChampsExistants(Personnel $personnel, array $donnees): void
    {
        $colonnes = Schema::getColumnListing($personnel->getTable());

        foreach ($donnees as $cle => $valeur) {
            if (in_array($cle, $colonnes, true)) {
                $personnel->{$cle} = $valeur === '' ? null : $valeur;
            }
        }
    }
}