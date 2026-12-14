<?php

namespace App\Http\Controllers;

use App\Models\EtapeOnboarding;
use App\Models\SupportDoc;
use App\Models\OnboardingCollaborateur;
use App\Models\QuestionQuizz;
use App\Models\ReponseQuizz;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Illuminate\Support\Facades\Storage;

class OnboardingController extends Controller
{
    private const SECONDES_PAR_QUESTION = 10;

    public function index(Request $request)
{
    $user = auth()->user();
    $idPersonnel = (int) ($user->id_personnel ?? 0);

    if (!$idPersonnel) {
        abort(403, 'Aucun dossier collaborateur rattaché à ce compte.');
    }

    $etapes = EtapeOnboarding::with([
        'documentsOnboarding' => fn ($q) => $q->orderBy('id'),
        'documentsOnboarding.typeDoc',
        'documentsOnboarding.supports' => fn ($q) => $q->orderBy('id'),
        'questions' => fn ($q) => $q->orderBy('id'),
        'questions.reponses' => fn ($q) => $q->orderBy('id'),
    ])
        ->orderBy('ordre')
        ->orderBy('id')
        ->get();

    $tentativesParEtape = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
        ->orderByDesc('date_heure')
        ->orderByDesc('id')
        ->get()
        ->groupBy('id_etape_onboarding');

    $etapePrecedenteValidee = true;
    $parcours = [];

    foreach ($etapes as $index => $etape) {
        $historique = $tentativesParEtape->get($etape->id, collect());
        $estValidee = $historique->contains(fn ($t) => (bool) $t->valide);
        $derniereTentative = $historique->first();

        $estDebloquee = ($index === 0) ? true : $etapePrecedenteValidee;

        $questions = $etape->questions->map(function ($q) {
            return [
                'id' => $q->id,
                'question' => $q->question,
                'duree_secondes' => (int) ($q->duree_secondes ?? 10),
                'reponses' => $q->reponses->map(fn ($r) => [
                    'id' => $r->id,
                    'reponse' => $r->reponse,
                ])->values(),
            ];
        })->values();

        $points = $etape->documentsOnboarding->map(function ($doc) {
            return [
                'id' => $doc->id,
                'titre' => $doc->typeDoc?->titre ?? 'Point',
                'description' => $doc->typeDoc?->description ?? '',
                'supports' => $doc->supports->map(function ($s) {
                    $raw = (string) ($s->support ?? '');
                    $estUrl = str_starts_with($raw, 'http://') || str_starts_with($raw, 'https://');
                    $nomFichier = $estUrl
                        ? 'Lien externe'
                        : basename(parse_url($raw, PHP_URL_PATH) ?: $raw);

                    return [
                        'id' => $s->id,
                        'support' => $raw,
                        'est_url' => $estUrl,
                        'nom_fichier' => $nomFichier ?: "Support #{$s->id}",
                    ];
                })->values(),
            ];
        })->values();

        $parcours[] = [
            'id' => $etape->id,
            'ordre' => (int) ($etape->ordre ?? ($index + 1)),
            'libelle' => $etape->libelle,
            'moyenne_debloquee' => (float) $etape->moyenne_debloquee,
            'est_debloquee' => $estDebloquee,
            'est_validee' => $estValidee,
            'peut_repasser_quizz' => $estDebloquee && !$estValidee && $questions->count() > 0,
            'duree_quizz_secondes' => (int) $questions->sum('duree_secondes'),
            'derniere_tentative' => $derniereTentative ? [
                'score' => (int) $derniereTentative->score,
                'valide' => (bool) $derniereTentative->valide,
                'date_heure' => $derniereTentative->date_heure,
            ] : null,
            'points' => $points,
            'questions' => $questions,
        ];

        $etapePrecedenteValidee = $estValidee;
    }

    $etapeActiveId = (int) $request->input('etape', 0);
    if (!$etapeActiveId) {
        $premiereNonValidee = collect($parcours)->first(fn ($e) => $e['est_debloquee'] && !$e['est_validee']);
        $etapeActiveId = $premiereNonValidee['id'] ?? ($parcours[0]['id'] ?? null);
    }

    $valideesCount = collect($parcours)->where('est_validee', true)->count();
    $totalCount = count($parcours);

    return Inertia::render('Onboarding/Index', [
        'parcours' => $parcours,
        'etapeActiveId' => $etapeActiveId,
        'progression' => [
            'validees' => $valideesCount,
            'total' => $totalCount,
            'pourcentage' => $totalCount > 0 ? round(($valideesCount / $totalCount) * 100) : 0,
        ],
    ]);
}

    public function soumettreQuizz(Request $request, $idEtape)
{
    $user = auth()->user();
    $idPersonnel = (int) ($user->id_personnel ?? 0);

    if (!$idPersonnel) {
        abort(403, 'Aucun dossier collaborateur rattaché à ce compte.');
    }

    $etape = EtapeOnboarding::with(['questions.reponses'])->findOrFail((int) $idEtape);

    // 1. Vérifier que les étapes précédentes (selon l'ordre) sont validées
    $etapesPrecedentes = EtapeOnboarding::where('ordre', '<', $etape->ordre)
        ->orderBy('ordre')
        ->pluck('id');

    foreach ($etapesPrecedentes as $idPrec) {
        $precValidee = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
            ->where('id_etape_onboarding', $idPrec)
            ->where('valide', true)
            ->exists();

        if (!$precValidee) {
            return back()->with('error', 'Vous devez d\'abord valider les étapes précédentes.');
        }
    }

    // 2. Si l'étape est déjà validée, plus besoin de repasser le quizz
    $dejaValidee = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
        ->where('id_etape_onboarding', $etape->id)
        ->where('valide', true)
        ->exists();

    if ($dejaValidee) {
        return back()->with('success', 'Cette étape est déjà validée. Les supports restent consultables.');
    }

    $validated = $request->validate([
        'reponses' => 'nullable|array',
        'expirees' => 'nullable|array',
    ]);

    $reponsesSoumises = $validated['reponses'] ?? [];
    $expirees = $validated['expirees'] ?? [];

    // 3. Vérification anti-triche globale sur la durée totale des questions de l'étape
    $sessionKey = "onboarding_quizz_debut_{$idPersonnel}_{$etape->id}";
    $debutQuizz = session()->pull($sessionKey);
    $dureeTotaleMax = (int) $etape->questions->sum(fn ($q) => (int) ($q->duree_secondes ?? 10));
    $tempsDepasseGlobalement = false;

    if ($debutQuizz && $dureeTotaleMax > 0) {
        $ecouleSecondes = now()->diffInSeconds($debutQuizz);
        // Marge de tolérance de 5 secondes pour les transitions réseau
        if ($ecouleSecondes > ($dureeTotaleMax + 5)) {
            $tempsDepasseGlobalement = true;
        }
    }

    $pointsObtenus = 0;
    $pointsMax = 0;

    foreach ($etape->questions as $question) {
        $maxQuestion = (int) ($question->reponses->max('note') ?? 0);
        $pointsMax += $maxQuestion;

        // Si le temps de la question a expiré ou si la durée globale est dépassée -> 0 point
        $estExpiree = $tempsDepasseGlobalement
            || !empty($expirees[$question->id])
            || !empty($expirees[(string) $question->id]);

        if ($estExpiree) {
            continue;
        }

        $idReponseChoisie = $reponsesSoumises[$question->id] ?? $reponsesSoumises[(string) $question->id] ?? null;

        if (!is_null($idReponseChoisie) && $idReponseChoisie !== '') {
            $reponseChoisie = $question->reponses->firstWhere('id', (int) $idReponseChoisie);
            if ($reponseChoisie) {
                $pointsObtenus += max(0, (int) $reponseChoisie->note);
            }
        }
    }

    // Ramener la note sur 10 pour comparer à moyenne_debloquee (note /10)
    $noteSur10 = $pointsMax > 0
        ? round(($pointsObtenus / $pointsMax) * 10, 2)
        : 10.0;

    $estValide = $noteSur10 >= (float) $etape->moyenne_debloquee;

    DB::transaction(function () use ($idPersonnel, $etape, $pointsObtenus, $estValide) {
        OnboardingCollaborateur::create([
            'id_personnel' => $idPersonnel,
            'id_etape_onboarding' => $etape->id,
            'score' => $pointsObtenus,
            'valide' => $estValide,
            'date_heure' => now(),
        ]);
    });

    if ($estValide) {
        return back()->with(
            'success',
            "Étape validée avec la note de {$noteSur10}/10 (seuil requis : {$etape->moyenne_debloquee}/10). L'étape suivante est débloquée !"
        );
    }

    return back()->with(
        'error',
        "Note obtenue : {$noteSur10}/10 (moyenne requise : {$etape->moyenne_debloquee}/10). Les questions expirées valent 0 point. Veuillez repasser le quizz."
    );
}

    public function telechargerSupport(int $supportId)
{
    $user = auth()->user();
    if (!$user?->id_personnel) {
        abort(403);
    }

    // Adaptez le modèle/table selon votre nom de classe pour `supports` (ex. SupportDocumentOnboarding)
    $support = \App\Models\SupportDoc::findOrFail($supportId);
    $chemin = trim((string) ($support->support ?? ''));

    if ($chemin === '' || str_starts_with($chemin, 'http://') || str_starts_with($chemin, 'https://')) {
        abort(404, 'Ce support n’est pas un fichier téléchargeable.');
    }

    // Nettoie un éventuel préfixe "storage/" ou "/storage/"
    $cheminRelatif = preg_replace('#^/?storage/#', '', $chemin);

    $disk = Storage::disk('public')->exists($cheminRelatif)
        ? 'public'
        : (Storage::disk('local')->exists($cheminRelatif) ? 'local' : null);

    if ($disk === null) {
        abort(404, 'Fichier introuvable sur le serveur.');
    }

    return Storage::disk($disk)->download($cheminRelatif, basename($cheminRelatif));
}
}
