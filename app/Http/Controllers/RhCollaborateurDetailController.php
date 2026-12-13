<?php

namespace App\Http\Controllers;

use App\Models\Personnel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Illuminate\Support\Facades\Route;

class RhCollaborateurDetailController extends Controller
{
    public function show(int $id)
{
    $user = auth()->user();
    $codeRole = strtoupper(trim((string) ($user?->role?->code ?? '')));
    $idPersonnelConnecte = (int) ($user?->id_personnel ?? 0);

    $relations = [
        'poste_actuel',
        'departement',
        'chef_hierarchique',
        'situation_matrimoniale',
        'contactsUrgence',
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

    $estRh = in_array($codeRole, ['RH', 'RESSOURCES_HUMAINES'], true);
    $estChef = in_array($codeRole, ['CHEF_HIERARCHIQUE', 'CHEF', 'MANAGER'], true);

    if ($estRh) {
        $peutEditer = true;
        $peutVoirDossier = true;
    } elseif ($estChef) {
        $estDansSonEquipe = $idPersonnelConnecte > 0
            && (int) $collaborateur->id_chef_hierarchique === $idPersonnelConnecte;

        if (!$estDansSonEquipe) {
            abort(403, 'Vous ne pouvez consulter que les collaborateurs de votre équipe.');
        }

        $peutEditer = false;
        $peutVoirDossier = false;
    } else {
        abort(403, 'Accès non autorisé à la fiche collaborateur.');
    }
    // Adaptez les noms de routes (ex. 'chef.equipe.index' et 'rh.collaborateurs.index') selon votre routes/web.php
    $urlRetour = $estRh
        ? (Route::has('collaborateurs.index') ? route('collaborateurs.index') : '/collaborateurs')
        : (Route::has('equipe.mes-collaborateurs') ? route('equipe.mes-collaborateurs') : '/equipe/mes-collaborateurs');

    return Inertia::render('RH/CollaborateurDetail', [
        'personnel' => $collaborateur,
        'permissions' => [
            'peut_editer' => $peutEditer,
            'peut_voir_dossier' => $peutVoirDossier,
            'est_rh' => $estRh,
            'url_retour' => $urlRetour, 
        ],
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
        'contacts_urgence.*.nom' => 'nullable|string|max:150',
        'contacts_urgence.*.relation' => 'nullable|string|max:100',
        'contacts_urgence.*.contact' => 'nullable|string|max:50',
    ]);

    DB::transaction(function () use ($personnel, $validated) {
        $this->appliquerChampsExistants($personnel, $validated);
        $personnel->save();

        if (array_key_exists('contacts_urgence', $validated) && method_exists($personnel, 'contactsUrgence')) {
            $idsConserves = [];

            foreach (($validated['contacts_urgence'] ?? []) as $cu) {
                $nom = trim((string) ($cu['nom'] ?? ''));
                $relation = trim((string) ($cu['relation'] ?? ''));
                $contact = trim((string) ($cu['contact'] ?? ''));

                if ($nom === '' && $relation === '' && $contact === '') {
                    continue;
                }

                $payload = [
                    'nom' => $nom,
                    'relation' => $relation !== '' ? $relation : null,
                    'contact' => $contact,
                ];

                if (!empty($cu['id'])) {
                    $modele = $personnel->contactsUrgence()->where('id', (int) $cu['id'])->first();
                    if ($modele) {
                        $modele->update($payload);
                        $idsConserves[] = (int) $modele->id;
                        continue;
                    }
                }

                $cree = $personnel->contactsUrgence()->create($payload);
                $idsConserves[] = (int) $cree->id;
            }

            if (count($idsConserves) > 0) {
                $personnel->contactsUrgence()->whereNotIn('id', $idsConserves)->delete();
            } else {
                $personnel->contactsUrgence()->delete();
            }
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

        // Normalisation des types avant validation
        $input = $request->all();

        if (!empty($input['diplomes']) && is_array($input['diplomes'])) {
            foreach ($input['diplomes'] as $key => $d) {
                if (array_key_exists('annee', $d)) {
                    $input['diplomes'][$key]['annee'] = ($d['annee'] === null || $d['annee'] === '')
                        ? null
                        : (string) $d['annee'];
                }
                if (array_key_exists('etablissement', $d)) {
                    $input['diplomes'][$key]['etablissement'] = ($d['etablissement'] === null || $d['etablissement'] === '')
                        ? null
                        : (string) $d['etablissement'];
                }
            }
        }

        if (!empty($input['competences']) && is_array($input['competences'])) {
            foreach ($input['competences'] as $key => $c) {
                if (isset($c['niveau']) && $c['niveau'] !== '') {
                    $input['competences'][$key]['niveau'] = (int) $c['niveau'];
                }
            }
        }

        if (!empty($input['langues']) && is_array($input['langues'])) {
            foreach ($input['langues'] as $key => $l) {
                if (isset($l['niveau']) && $l['niveau'] !== '') {
                    $input['langues'][$key]['niveau'] = (int) $l['niveau'];
                }
            }
        }

        $request->replace($input);

        $validated = $request->validate([
            'diplomes' => 'nullable|array',
            'diplomes.*.id' => 'nullable|integer',
            'diplomes.*.id_diplome' => 'nullable|integer',
            'diplomes.*.id_filiere' => 'nullable|integer',
            'diplomes.*.etablissement' => 'nullable|string|max:200',
            'diplomes.*.annee' => 'nullable|string|max:20',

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
            if (isset($validated['diplomes']) && method_exists($personnel, 'diplomes')) {
                $rel = $personnel->diplomes();
                $idsConserves = [];

                foreach ($validated['diplomes'] as $d) {
                    $payload = [
                        'etablissement' => $d['etablissement'] ?? '',
                        'annee' => $d['annee'] ?? '',
                    ];
                    if (!empty($d['id_diplome'])) {
                        $payload['id_diplome'] = (int) $d['id_diplome'];
                    }
                    if (!empty($d['id_filiere'])) {
                        $payload['id_filiere'] = (int) $d['id_filiere'];
                    }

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

            if (isset($validated['competences']) && method_exists($personnel, 'competences')) {
                $rel = $personnel->competences();
                $idsConserves = [];

                foreach ($validated['competences'] as $c) {
                    $payload = [
                        'niveau' => (int) $c['niveau'],
                    ];
                    if (!empty($c['id_competence'])) {
                        $payload['id_competence'] = (int) $c['id_competence'];
                    }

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

            if (isset($validated['langues']) && method_exists($personnel, 'langues')) {
                $rel = $personnel->langues();
                $idsConserves = [];

                foreach ($validated['langues'] as $l) {
                    $payload = [
                        'niveau' => (int) $l['niveau'],
                    ];
                    if (!empty($l['id_langue'])) {
                        $payload['id_langue'] = (int) $l['id_langue'];
                    }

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