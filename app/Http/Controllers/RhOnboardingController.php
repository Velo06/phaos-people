<?php

namespace App\Http\Controllers;

use App\Models\DocumentOnboarding;
use App\Models\EtapeOnboarding;
use App\Models\OnboardingCollaborateur;
use App\Models\QuestionQuizz;
use App\Models\ReponseQuizz;
use App\Models\SupportDoc;
use App\Models\TypeDoc;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class RhOnboardingController extends Controller
{
    private function estRh($user): bool
    {
        if (!$user) {
            return false;
        }

        $roleCode = strtoupper(trim((string) ($user->role?->code ?? $user->role?->libelle ?? '')));
        return in_array($roleCode, ['RH', 'ADMIN', 'SUPERADMIN'], true);
    }

    private function verifierRh(): void
    {
        if (!$this->estRh(auth()->user())) {
            abort(403, 'Accès réservé aux responsables RH.');
        }
    }

    public function index(Request $request)
    {
        $this->verifierRh();

        $etapes = EtapeOnboarding::with([
            'documentsOnboarding' => fn ($q) => $q->orderBy('id'),
            'documentsOnboarding.typeDoc',
            'documentsOnboarding.supports' => fn ($q) => $q->orderBy('id'),
            'questions' => fn ($q) => $q->orderBy('id'),
            'questions.reponses' => fn ($q) => $q->orderBy('id'),
        ])
            ->orderBy('ordre')
            ->get();

        $etapeActiveId = (int) $request->input('etape', $etapes->first()?->id ?? 0);

        return Inertia::render('RH/GestionOnboarding', [
            'etapes' => $etapes,
            'etapeActiveId' => $etapeActiveId,
        ]);
    }

    // ==================== ÉTAPES ====================

    // Dans RhOnboardingController.php

public function storeEtape(Request $request)
{
    $this->verifierRh();

    $prochainOrdre = (int) EtapeOnboarding::max('ordre') + 1;

    $validated = $request->validate([
        'libelle' => 'required|string|max:150|unique:etape_onboarding,libelle',
        'moyenne_debloquee' => 'required|numeric|min:5|max:9.9',
        'ordre' => 'nullable|integer|min:1',
    ]);

    $ordreCible = isset($validated['ordre']) && (int) $validated['ordre'] > 0
        ? (int) $validated['ordre']
        : $prochainOrdre;

    $etape = DB::transaction(function () use ($validated, $ordreCible) {
        // Si l'ordre existe déjà, on décale d'un cran les étapes à partir de cet ordre
        $ordreExiste = EtapeOnboarding::where('ordre', $ordreCible)->exists();
        if ($ordreExiste) {
            EtapeOnboarding::where('ordre', '>=', $ordreCible)
                ->orderByDesc('ordre')
                ->increment('ordre');
        }

        return EtapeOnboarding::create([
            'libelle' => trim($validated['libelle']),
            'moyenne_debloquee' => round((float) $validated['moyenne_debloquee'], 1),
            'ordre' => $ordreCible,
        ]);
    });

    return redirect()
        ->route('rh.onboarding.index', ['etape' => $etape->id])
        ->with('success', "Étape créée à l'ordre {$etape->ordre}.");
}

public function updateEtape(Request $request, $id)
{
    $this->verifierRh();

    $etape = EtapeOnboarding::findOrFail((int) $id);

    $validated = $request->validate([
        'libelle' => [
            'required',
            'string',
            'max:150',
            Rule::unique('etape_onboarding', 'libelle')->ignore($etape->id),
        ],
        'moyenne_debloquee' => 'required|numeric|min:5|max:9.9',
        'ordre' => 'required|integer|min:1',
    ]);

    $nouvelOrdre = (int) $validated['ordre'];

    DB::transaction(function () use ($etape, $validated, $nouvelOrdre) {
        $ancienOrdre = (int) $etape->ordre;

        if ($nouvelOrdre !== $ancienOrdre) {
            $conflit = EtapeOnboarding::where('id', '!=', $etape->id)
                ->where('ordre', $nouvelOrdre)
                ->exists();

            if ($conflit) {
                EtapeOnboarding::where('id', '!=', $etape->id)
                    ->where('ordre', '>=', $nouvelOrdre)
                    ->orderByDesc('ordre')
                    ->increment('ordre');
            }
        }

        $etape->update([
            'libelle' => trim($validated['libelle']),
            'moyenne_debloquee' => round((float) $validated['moyenne_debloquee'], 1),
            'ordre' => $nouvelOrdre,
        ]);
    });

    return back()->with('success', 'Étape mise à jour avec succès.');
}

    public function destroyEtape($id)
    {
        $this->verifierRh();

        $etape = EtapeOnboarding::findOrFail((int) $id);

        $utilisee = OnboardingCollaborateur::where('id_etape_onboarding', $etape->id)->exists();
        if ($utilisee) {
            return back()->with(
                'error',
                'Impossible de supprimer cette étape : des collaborateurs ont déjà une progression enregistrée dessus.'
            );
        }

        DB::transaction(function () use ($etape) {
            foreach ($etape->documentsOnboarding as $doc) {
                $this->supprimerFichiersSupports($doc);
            }
            $etape->delete();
        });

        return redirect()
            ->route('rh.onboarding.index')
            ->with('success', 'Étape supprimée avec succès.');
    }

    // ==================== POINTS & SUPPORTS (type_docs + document_onboarding + support_docs) ====================

    public function storePoint(Request $request, $idEtape)
    {
        $this->verifierRh();

        $etape = EtapeOnboarding::findOrFail((int) $idEtape);

        $validated = $request->validate([
            'titre' => 'required|string|max:150',
            'description' => 'nullable|string',
            'fichiers' => 'nullable|array',
            'fichiers.*' => 'file|mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png|max:15360',
            'liens' => 'nullable|array',
            'liens.*' => 'nullable|string|max:500',
        ]);

        DB::transaction(function () use ($etape, $validated, $request) {
            $typeDoc = TypeDoc::create([
                'titre' => trim($validated['titre']),
                'description' => trim((string) ($validated['description'] ?? '')),
            ]);

            $docOnboarding = DocumentOnboarding::create([
                'id_type' => $typeDoc->id,
                'id_etape' => $etape->id,
            ]);

            // Enregistrer les fichiers téléversés
            if ($request->hasFile('fichiers')) {
                foreach ($request->file('fichiers') as $fichier) {
                    $chemin = $fichier->store("onboarding/etape_{$etape->id}", 'public');
                    SupportDoc::create([
                        'id_document' => $docOnboarding->id,
                        'support' => $chemin,
                    ]);
                }
            }

            // Enregistrer les liens externes éventuels
            foreach ($validated['liens'] ?? [] as $lien) {
                $lienPropre = trim((string) $lien);
                if ($lienPropre !== '') {
                    SupportDoc::create([
                        'id_document' => $docOnboarding->id,
                        'support' => $lienPropre,
                    ]);
                }
            }
        });

        return back()->with('success', 'Point et supports ajoutés à l\'étape.');
    }

    public function updatePoint(Request $request, $idDocument)
    {
        $this->verifierRh();

        $doc = DocumentOnboarding::with('typeDoc')->findOrFail((int) $idDocument);

        $validated = $request->validate([
            'titre' => 'required|string|max:150',
            'description' => 'nullable|string',
        ]);

        $doc->typeDoc?->update([
            'titre' => trim($validated['titre']),
            'description' => trim((string) ($validated['description'] ?? '')),
        ]);

        $doc->touch();

        return back()->with('success', 'Point mis à jour avec succès.');
    }

    public function destroyPoint($idDocument)
    {
        $this->verifierRh();

        $doc = DocumentOnboarding::with(['typeDoc', 'supports'])->findOrFail((int) $idDocument);

        DB::transaction(function () use ($doc) {
            $this->supprimerFichiersSupports($doc);
            $typeDoc = $doc->typeDoc;
            $doc->delete();

            if ($typeDoc && !DocumentOnboarding::where('id_type', $typeDoc->id)->exists()) {
                $typeDoc->delete();
            }
        });

        return back()->with('success', 'Point et ses supports supprimés.');
    }

    public function storeSupport(Request $request, $idDocument)
    {
        $this->verifierRh();

        $doc = DocumentOnboarding::findOrFail((int) $idDocument);

        $validated = $request->validate([
            'type_support' => ['required', Rule::in(['fichier', 'lien'])],
            'fichier' => 'required_if:type_support,fichier|nullable|file|mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png|max:15360',
            'lien' => 'required_if:type_support,lien|nullable|string|max:500',
        ]);

        if ($validated['type_support'] === 'fichier' && $request->hasFile('fichier')) {
            $chemin = $request->file('fichier')->store("onboarding/etape_{$doc->id_etape}", 'public');
            SupportDoc::create([
                'id_document' => $doc->id,
                'support' => $chemin,
            ]);
        } else {
            SupportDoc::create([
                'id_document' => $doc->id,
                'support' => trim((string) $validated['lien']),
            ]);
        }

        return back()->with('success', 'Support ajouté au point.');
    }

    public function destroySupport($idSupport)
    {
        $this->verifierRh();

        $support = SupportDoc::findOrFail((int) $idSupport);

        if (!str_starts_with($support->support, 'http://') && !str_starts_with($support->support, 'https://')) {
            Storage::disk('public')->delete($support->support);
        }

        $support->delete();

        return back()->with('success', 'Support supprimé.');
    }

    // ==================== QUESTIONS & RÉPONSES QUIZZ ====================

    public function storeQuestion(Request $request, $idEtape)
    {
        $this->verifierRh();

        $etape = EtapeOnboarding::findOrFail((int) $idEtape);

        $validated = $request->validate([
            'question' => 'required|string',
            'duree_secondes' => 'required|integer|min:5|max:300',
            'reponses' => 'required|array|min:2',
            'reponses.*.reponse' => 'required|string',
            'reponses.*.note' => 'required|integer|min:0|max:100',
        ]);

        DB::transaction(function () use ($etape, $validated) {
            $question = QuestionQuizz::create([
                'id_etape_onboarding' => $etape->id,
                'question' => trim($validated['question']),
                'duree_secondes' => (int) $validated['duree_secondes'],
            ]);

            foreach ($validated['reponses'] as $rep) {
                ReponseQuizz::create([
                    'id_question' => $question->id,
                    'reponse' => trim($rep['reponse']),
                    'note' => (int) $rep['note'],
                ]);
            }
        });

        return back()->with('success', 'Question et réponses ajoutées au quizz.');
    }

    public function updateQuestion(Request $request, $idQuestion)
    {
        $this->verifierRh();

        $question = QuestionQuizz::findOrFail((int) $idQuestion);

        $validated = $request->validate([
            'question' => 'required|string',
            'duree_secondes' => 'required|integer|min:5|max:300',
            'reponses' => 'required|array|min:2',
            'reponses.*.id' => 'nullable|integer',
            'reponses.*.reponse' => 'required|string',
            'reponses.*.note' => 'required|integer|min:0|max:100',
        ]);

        DB::transaction(function () use ($question, $validated) {
            $question->update([
                'question' => trim($validated['question']),
                'duree_secondes' => (int) $validated['duree_secondes'],
            ]);

            $idsConserves = [];

            foreach ($validated['reponses'] as $rep) {
                if (!empty($rep['id'])) {
                    $reponseExistante = ReponseQuizz::where('id_question', $question->id)
                        ->where('id', (int) $rep['id'])
                        ->first();

                    if ($reponseExistante) {
                        $reponseExistante->update([
                            'reponse' => trim($rep['reponse']),
                            'note' => (int) $rep['note'],
                        ]);
                        $idsConserves[] = $reponseExistante->id;
                        continue;
                    }
                }

                $nouvelle = ReponseQuizz::create([
                    'id_question' => $question->id,
                    'reponse' => trim($rep['reponse']),
                    'note' => (int) $rep['note'],
                ]);
                $idsConserves[] = $nouvelle->id;
            }

            ReponseQuizz::where('id_question', $question->id)
                ->whereNotIn('id', $idsConserves)
                ->delete();
        });

        return back()->with('success', 'Question mise à jour avec succès.');
    }

    public function destroyQuestion($idQuestion)
    {
        $this->verifierRh();

        $question = QuestionQuizz::findOrFail((int) $idQuestion);
        $question->delete(); // Cascade supprime les reponse_quizz associées

        return back()->with('success', 'Question supprimée du quizz.');
    }

    private function supprimerFichiersSupports(DocumentOnboarding $doc): void
    {
        foreach ($doc->supports as $sup) {
            if (!str_starts_with($sup->support, 'http://') && !str_starts_with($sup->support, 'https://')) {
                Storage::disk('public')->delete($sup->support);
            }
        }
    }
}
