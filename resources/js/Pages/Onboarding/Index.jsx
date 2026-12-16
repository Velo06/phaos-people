import React, { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    CheckCircle2,
    Clock,
    ExternalLink,
    FileText,
    HelpCircle,
    Lock,
    RotateCcw,
    Download
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function OnboardingIndex({ parcours = [], etapeActiveId, progression }) {
    const { flash } = usePage().props;

    const [selectedId, setSelectedId] = useState(etapeActiveId || parcours[0]?.id || null);
    const [quizzActif, setQuizzActif] = useState(false);
    const [indexQuestion, setIndexQuestion] = useState(0);
    const [reponsesChoisies, setReponsesChoisies] = useState({});
    const [questionsExpirees, setQuestionsExpirees] = useState({});
    const [tempsRestant, setTempsRestant] = useState(0);

    const etapeCourante = parcours.find((e) => e.id === selectedId) || parcours[0] || null;
    const questions = etapeCourante?.questions || [];
    const questionCourante = questions[indexQuestion] || null;

    // Réinitialiser l'état du quizz lorsqu'on change d'étape ou que l'étape est validée
    useEffect(() => {
        setQuizzActif(false);
        setIndexQuestion(0);
        setReponsesChoisies({});
        setQuestionsExpirees({});
        setTempsRestant(Number(etapeCourante?.questions?.[0]?.duree_secondes || 10));
    }, [etapeCourante?.id, etapeCourante?.est_validee]);

    // Charger la durée propre à la question courante quand on passe à la question suivante
    useEffect(() => {
        if (!quizzActif || !questionCourante) return;
        setTempsRestant(Number(questionCourante.duree_secondes || 10));
    }, [quizzActif, indexQuestion, questionCourante?.id]);

    const passerQuestionSuivanteOuTerminer = (
        estExpiree = false,
        reponsesSnapshot = reponsesChoisies,
        expireesSnapshot = questionsExpirees
    ) => {
        if (!etapeCourante || !questionCourante) return;

        const majExpirees = estExpiree
            ? { ...expireesSnapshot, [questionCourante.id]: true }
            : expireesSnapshot;

        const majReponses = estExpiree
            ? { ...reponsesSnapshot, [questionCourante.id]: null }
            : reponsesSnapshot;

        setQuestionsExpirees(majExpirees);
        setReponsesChoisies(majReponses);

        if (indexQuestion + 1 < questions.length) {
            setIndexQuestion((prev) => prev + 1);
        } else {
            setQuizzActif(false);
            router.post(
                route('onboarding.quizz.soumettre', etapeCourante.id),
                {
                    reponses: majReponses,
                    expirees: majExpirees,
                },
                {
                    preserveScroll: true,
                }
            );
        }
    };

    // Décompte seconde par seconde pour la question courante
    useEffect(() => {
        if (!quizzActif || !questionCourante) return;

        if (tempsRestant <= 0) {
            passerQuestionSuivanteOuTerminer(true);
            return;
        }

        const interval = setInterval(() => {
            setTempsRestant((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        return () => clearInterval(interval);
    }, [quizzActif, tempsRestant, questionCourante?.id]);

    const demarrerQuizz = () => {
        if (!etapeCourante || !etapeCourante.peut_repasser_quizz || questions.length === 0) return;
        setReponsesChoisies({});
        setQuestionsExpirees({});
        setIndexQuestion(0);
        setTempsRestant(Number(questions[0]?.duree_secondes || 10));
        setQuizzActif(true);
    };

    const formaterTemps = (sec) => {
        const s = Math.max(0, Number(sec || 0));
        const mins = Math.floor(s / 60);
        const rem = s % 60;
        return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    };

    const estDerniereQuestion = indexQuestion + 1 >= questions.length;

    return (
        <AuthenticatedLayout>
            <Head title="Parcours Onboarding - PHAOS PEOPLE" />

            <div className="max-w-6xl mx-auto space-y-6 pb-12">
                {/* En-tête + progression globale */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Parcours d'Onboarding Collaborateur
                        </h1>
                        <p className="text-xs text-slate-500">
                            Consultez les supports de chaque étape et validez le quizz avec la moyenne pour débloquer la suite.
                        </p>
                    </div>

                    <div className="phaos-card py-2.5 px-4 min-w-[220px]">
                        <div className="flex items-center justify-between text-xs font-bold text-phaos-navy mb-1">
                            <span>Progression</span>
                            <span>
                                {progression?.validees ?? 0}/{progression?.total ?? 0} ({progression?.pourcentage ?? 0}%)
                            </span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div
                                className="bg-[#004B87] h-2 rounded-full transition-all"
                                style={{ width: `${progression?.pourcentage ?? 0}%` }}
                            />
                        </div>
                    </div>
                </div>

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm font-medium">
                        {flash.error}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                    {/* Colonne gauche : liste séquentielle des étapes */}
                    <div className="phaos-card space-y-2">
                        <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider pb-2 border-b">
                            Étapes du parcours
                        </h2>

                        {parcours.map((etape, idx) => {
                            const active = etapeCourante?.id === etape.id;
                            return (
                                <button
                                    key={etape.id}
                                    type="button"
                                    disabled={!etape.est_debloquee}
                                    onClick={() => setSelectedId(etape.id)}
                                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${
                                        !etape.est_debloquee
                                            ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                                            : active
                                            ? 'bg-[#FFF7ED] border-[#004B87] text-phaos-navy font-bold shadow-sm'
                                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                    }`}
                                >
                                    <div>
                                        <div className="text-[10px] uppercase opacity-75">Étape {idx + 1}</div>
                                        <div className="line-clamp-1">{etape.libelle}</div>
                                    </div>

                                    {etape.est_validee ? (
                                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                    ) : !etape.est_debloquee ? (
                                        <Lock size={15} className="text-slate-400 shrink-0" />
                                    ) : null}
                                </button>
                            );
                        })}
                    </div>

                    {/* Colonne droite : détails de l'étape sélectionnée */}
                    {etapeCourante && (
                        <div className="lg:col-span-3 space-y-6">
                            {/* Bandeau de l'étape */}
                            <div className="phaos-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-phaos-navy">
                                        {etapeCourante.libelle}
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Moyenne requise pour débloquer l'étape suivante :{' '}
                                        <strong>{etapeCourante.moyenne_debloquee}/10</strong>
                                    </p>
                                </div>

                                {etapeCourante.est_validee ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
                                        <CheckCircle2 size={14} />
                                        Étape validée (supports consultables)
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 w-fit">
                                        <HelpCircle size={14} />
                                        Quizz requis
                                    </span>
                                )}
                            </div>

                            {/* Points & Supports (toujours consultables une fois l'étape débloquée, y compris après validation) */}
                            <div className="phaos-card space-y-4">
                                <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                                    Points & Supports de l'étape
                                </h3>

                                {etapeCourante.points.length === 0 ? (
                                    <p className="text-xs text-slate-500">
                                        Aucun document support enregistré pour cette étape.
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {etapeCourante.points.map((point, pIdx) => (
                                            <div
                                                key={point.id}
                                                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                                            >
                                                <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                                                    <FileText size={16} className="text-orange-600" />
                                                    <span>
                                                        {pIdx + 1}. {point.titre}
                                                    </span>
                                                </div>

                                                {point.description && (
                                                    <p className="text-xs text-slate-600">{point.description}</p>
                                                )}

                                                {point.supports.length > 0 && (
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {point.supports.map((sup, sIdx) => {
                                                            const hrefDirect = sup.support.startsWith('http')
                                                                ? sup.support
                                                                : `/storage/${sup.support.replace(/^\/?storage\/?/, '')}`;

                                                            return (
                                                                <div key={sup.id} className="inline-flex items-center gap-1.5">
                                                                    {sup.est_url ? (
                                                                        <a
                                                                            href={hrefDirect}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-orange-600 hover:bg-orange-50"
                                                                        >
                                                                            <ExternalLink size={13} />
                                                                            <span>Support {sIdx + 1} (lien)</span>
                                                                        </a>
                                                                    ) : (
                                                                        <>
                                                                            <a
                                                                                href={hrefDirect}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                                                                            >
                                                                                <ExternalLink size={13} />
                                                                                <span>Aperçu {sIdx + 1}</span>
                                                                            </a>
                                                                            <a
                                                                                href={route('onboarding.support.telecharger', sup.id)}
                                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white transition-colors"
                                                                            >
                                                                                <Download size={13} />
                                                                                <span>Télécharger</span>
                                                                            </a>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Bloc Quizz : masqué dès que l'étape est validée */}
                            {!etapeCourante.est_validee && questions.length > 0 && (
                                <div className="phaos-card space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                                        <div>
                                            <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                                {quizzActif
                                                    ? `Question ${indexQuestion + 1} sur ${questions.length}`
                                                    : `Quizz de validation`}
                                            </h3>
                                            {!quizzActif &&
                                                etapeCourante.derniere_tentative &&
                                                !etapeCourante.derniere_tentative.valide && (
                                                    <p className="text-xs text-red-600 mt-0.5">
                                                        Dernière tentative non validée (score :{' '}
                                                        {etapeCourante.derniere_tentative.score}). Vous devez repasser le
                                                        quizz.
                                                    </p>
                                                )}
                                        </div>

                                        {quizzActif && questionCourante && (
                                            <div
                                                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono text-sm font-bold border ${
                                                    tempsRestant <= 3
                                                        ? 'bg-red-50 text-red-700 border-red-200'
                                                        : 'bg-[#FFF7ED] text-orange-600 border-[#FED7AA]'
                                                }`}
                                            >
                                                <Clock size={16} />
                                                <span>{formaterTemps(tempsRestant)}</span>
                                            </div>
                                        )}
                                    </div>

                                    {!quizzActif ? (
                                        <div className="flex flex-wrap items-center justify-between gap-4 py-2">
                                            <p className="text-xs text-slate-600">
                                                Les questions s'affichent <strong>une par une</strong> avec un chronomètre
                                                individuel (aucun retour en arrière). Si le temps expire sur une question,
                                                elle vaut <strong>0 point</strong>.
                                            </p>

                                            <button
                                                type="button"
                                                onClick={demarrerQuizz}
                                                className="phaos-btn-primary inline-flex items-center gap-2 text-xs font-bold"
                                            >
                                                <RotateCcw size={14} />
                                                <span>
                                                    {etapeCourante.derniere_tentative
                                                        ? 'Repasser le quizz'
                                                        : 'Commencer le quizz'}
                                                </span>
                                            </button>
                                        </div>
                                    ) : (
                                        questionCourante && (
                                            <div className="space-y-5">
                                                <div className="space-y-3">
                                                    <p className="text-sm font-semibold text-slate-800">
                                                        {indexQuestion + 1}. {questionCourante.question}
                                                    </p>

                                                    <div className="space-y-2 pl-2">
                                                        {questionCourante.reponses.map((rep) => (
                                                            <label
                                                                key={rep.id}
                                                                className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs text-slate-700 cursor-pointer"
                                                            >
                                                                <input
                                                                    type="radio"
                                                                    name={`question_${questionCourante.id}`}
                                                                    value={rep.id}
                                                                    checked={
                                                                        Number(reponsesChoisies[questionCourante.id]) ===
                                                                        Number(rep.id)
                                                                    }
                                                                    onChange={() =>
                                                                        setReponsesChoisies((prev) => ({
                                                                            ...prev,
                                                                            [questionCourante.id]: rep.id,
                                                                        }))
                                                                    }
                                                                    className="text-orange-600"
                                                                />
                                                                <span>{rep.reponse}</span>
                                                            </label>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                                    <span className="text-[11px] text-slate-500">
                                                        Durée de cette question :{' '}
                                                        <strong>{questionCourante.duree_secondes || 10}s</strong>
                                                    </span>

                                                    <button
                                                        type="button"
                                                        onClick={() => passerQuestionSuivanteOuTerminer(false)}
                                                        className="phaos-btn-primary inline-flex items-center gap-2 text-xs font-bold px-5 py-2.5"
                                                    >
                                                        <span>
                                                            {estDerniereQuestion
                                                                ? 'Terminer et valider le quizz'
                                                                : 'Question suivante'}
                                                        </span>
                                                        <ArrowRight size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
