import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { CheckCircle2, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';

const questionVide = () => ({
    id: null,
    question: '',
    duree_secondes: 10,
    reponses: [
        { id: null, reponse: '', note: 10 },
        { id: null, reponse: '', note: 0 },
    ],
});

export default function QuizzTab({ etapeCourante }) {
    const [questionForm, setQuestionForm] = useState(questionVide());

    const ajouterChoixReponse = () => {
        setQuestionForm((prev) => ({
            ...prev,
            reponses: [...prev.reponses, { id: null, reponse: '', note: 0 }],
        }));
    };

    const retirerChoixReponse = (idx) => {
        if (questionForm.reponses.length <= 2) return;
        setQuestionForm((prev) => ({
            ...prev,
            reponses: prev.reponses.filter((_, i) => i !== idx),
        }));
    };

    const majChoixReponse = (idx, champ, valeur) => {
        setQuestionForm((prev) => ({
            ...prev,
            reponses: prev.reponses.map((r, i) => (i === idx ? { ...r, [champ]: valeur } : r)),
        }));
    };

    const editerQuestion = (q) => {
        setQuestionForm({
            id: q.id,
            question: q.question || '',
            duree_secondes: Number(q.duree_secondes || 10),
            reponses: (q.reponses || []).map((r) => ({
                id: r.id,
                reponse: r.reponse,
                note: Number(r.note || 0),
            })),
        });
    };

    const soumettreQuestion = (e) => {
        e.preventDefault();
        if (!etapeCourante) return;

        if (questionForm.id) {
            router.put(route('rh.onboarding.questions.update', questionForm.id), questionForm, {
                preserveScroll: true,
                onSuccess: () => setQuestionForm(questionVide()),
            });
        } else {
            router.post(route('rh.onboarding.questions.store', etapeCourante.id), questionForm, {
                preserveScroll: true,
                onSuccess: () => setQuestionForm(questionVide()),
            });
        }
    };

    const supprimerQuestion = (q) => {
        if (!confirm('Supprimer cette question et ses réponses ?')) return;
        router.delete(route('rh.onboarding.questions.destroy', q.id), { preserveScroll: true });
    };

    return (
        <div className="space-y-6">
            <form onSubmit={soumettreQuestion} className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                    <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        {questionForm.id ? 'Modifier la question' : 'Ajouter une question au quizz'}
                    </h3>
                    {questionForm.id && (
                        <button
                            type="button"
                            onClick={() => setQuestionForm(questionVide())}
                            className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                        >
                            <X size={14} /> Annuler édition
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-3">
                        <label className="phaos-label">Intitulé de la question *</label>
                        <input
                            type="text"
                            className="phaos-input text-xs"
                            placeholder="Ex. Quel est le niveau de validation requis avant l'envoi d'un livrable ?"
                            value={questionForm.question}
                            onChange={(e) => setQuestionForm({ ...questionForm, question: e.target.value })}
                            required
                        />
                    </div>

                    <div>
                        <label className="phaos-label">Timer (secondes) *</label>
                        <input
                            type="number"
                            min="5"
                            max="300"
                            className="phaos-input text-xs"
                            value={questionForm.duree_secondes}
                            onChange={(e) =>
                                setQuestionForm({
                                    ...questionForm,
                                    duree_secondes: Number(e.target.value || 10),
                                })
                            }
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <label className="phaos-label mb-0">
                            Choix de réponses (note en points, ex. 10 = bonne réponse, 0 = fausse)
                        </label>
                        <button
                            type="button"
                            onClick={ajouterChoixReponse}
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline"
                        >
                            <Plus size={13} /> Ajouter un choix
                        </button>
                    </div>

                    {questionForm.reponses.map((rep, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                            <input
                                type="text"
                                className="phaos-input text-xs flex-24"
                                placeholder={`Réponse ${idx + 1}`}
                                value={rep.reponse}
                                onChange={(e) => majChoixReponse(idx, 'reponse', e.target.value)}
                                required
                            />
                            <input
                                type="number"
                                min="0"
                                max="100"
                                className="phaos-input text-xs w-24"
                                title="Note / points attribués"
                                value={rep.note}
                                onChange={(e) => majChoixReponse(idx, 'note', Number(e.target.value || 0))}
                                required
                            />
                            {questionForm.reponses.length > 2 && (
                                <button
                                    type="button"
                                    onClick={() => retirerChoixReponse(idx)}
                                    className="text-red-500 hover:text-red-700 p-1"
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        className="phaos-btn-primary inline-flex items-center gap-1.5 text-xs font-bold"
                    >
                        <Plus size={14} />
                        <span>{questionForm.id ? 'Mettre à jour la question' : 'Ajouter la question'}</span>
                    </button>
                </div>
            </form>

            <div className="space-y-4">
                {(etapeCourante.questions || []).map((q, qIdx) => (
                    <div key={q.id} className="phaos-card space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-slate-800">
                                    {qIdx + 1}. {q.question}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-orange-600">
                                    <Clock size={12} /> {q.duree_secondes}s
                                </span>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => editerQuestion(q)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700"
                                >
                                    <Pencil size={13} /> Modifier
                                </button>
                                <button
                                    type="button"
                                    onClick={() => supprimerQuestion(q)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                                >
                                    <Trash2 size={13} /> Supprimer
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5 pl-3 border-l-2 border-slate-200">
                            {(q.reponses || []).map((rep) => (
                                <div key={rep.id} className="flex items-center justify-between text-xs py-1">
                                    <span
                                        className={
                                            Number(rep.note) > 0
                                                ? 'font-semibold text-emerald-700 inline-flex items-center gap-1.5'
                                                : 'text-slate-600'
                                        }
                                    >
                                        {Number(rep.note) > 0 && <CheckCircle2 size={13} />}
                                        {rep.reponse}
                                    </span>
                                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                        {rep.note} pt(s)
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
