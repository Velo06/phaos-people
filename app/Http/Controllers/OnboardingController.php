<?php

namespace App\Http\Controllers;

use App\Models\EtapeOnboarding;
use App\Models\OnboardingCollaborateur;
use App\Models\QuestionQuizz;
use App\Models\ReponseQuizz;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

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
            'documentsOnboarding.typeDoc',
            'documentsOnboarding.supports',
            'questions.reponses',
        ])
            ->orderBy('id')
            ->get();

        $tentativesParEtape = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
            ->orderByDesc('date_heure')
            ->get()
            ->groupBy('id_etape_onboarding');

        // Déterminer quelles étapes sont débloquées séquentiellement
        $etapePrecedenteValidee = true;
        $parcours = [];

        foreach ($etapes as $index => $etape) {
            $historique = $tentativesParEtape->get($etape->id, collect());
            $estValidee = $historique->contains(fn ($t) => (bool) $t->valide);
            $derniereTentative = $historique->first();

            $estDebloquee = ($index === 0) ? true : $etapePrecedenteValidee;

            // On ne renvoie pas les points/notes des réponses avant soumission pour éviter la triche
            $questions = $etape->questions->map(function ($q) {
                return [
                    'id' => $q->id,
                    'question' => $q->question,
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
                    'supports' => $doc->supports->map(fn ($s) => [
                        'id' => $s->id,
                        'support' => $s->support,
                    ])->values(),
                ];
            })->values();

            $parcours[] = [
                'id' => $etape->id,
                'libelle' => $etape->libelle,
                'moyenne_debloquee' => (float) $etape->moyenne_debloquee,
                'est_debloquee' => $estDebloquee,
                'est_validee' => $estValidee,
                'peut_repasser_quizz' => $estDebloquee && !$estValidee && $questions->count() > 0,
                'duree_quizz_secondes' => $questions->count() * self::SECONDES_PAR_QUESTION,
                'secondes_par_question' => self::SECONDES_PAR_QUESTION,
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

    $etape = EtapeOnboarding::with('questions.reponses')->findOrFail((int) $idEtape);

    // Vérifier que les étapes précédentes sont validées
    $etapesPrecedentes = EtapeOnboarding::where('id', '<', $etape->id)->orderBy('id')->pluck('id');
    foreach ($etapesPrecedentes as $idPrec) {
        $precValidee = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
            ->where('id_etape_onboarding', $idPrec)
            ->where('valide', true)
            ->exists();

        if (!$precValidee) {
            return back()->with('error', 'Vous devez d\'abord valider les étapes précédentes.');
        }
    }

    // Si l'étape est déjà validée, le quizz n'a plus à être repassé
    $dejaValidee = OnboardingCollaborateur::where('id_personnel', $idPersonnel)
        ->where('id_etape_onboarding', $etape->id)
        ->where('valide', true)
        ->exists();

    if ($dejaValidee) {
        return back()->with('success', 'Cette étape est déjà validée. Les supports restent consultables.');
    }

    $reponsesSoumises = $request->input('reponses', []);
    $expirees = $request->input('expirees', []);

    $pointsObtenus = 0;
    $pointsMax = 0;

    foreach ($etape->questions as $question) {
        $maxQuestion = (int) ($question->reponses->max('note') ?? 0);
        $pointsMax += $maxQuestion;

        // Si la question a expiré (temps écoulé), son score vaut 0
        $estExpiree = !empty($expirees[$question->id]) || !empty($expirees[(string) $question->id]);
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

    // Moyenne ramenée sur 10 pour comparer avec moyenne_debloquee (note /10)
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
}
