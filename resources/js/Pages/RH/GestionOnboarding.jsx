import React, { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { FileText, HelpCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PointsSupportsTab from '@/Pages/RH/Onboarding/PointsSupportsTab';
import QuizzTab from '@/Pages/RH/Onboarding/QuizzTab';
import '@/../css/collaborateur.css';

export default function GestionOnboarding({ etapes = [], etapeActiveId }) {
    const { flash, errors } = usePage().props;

    const [selectedEtapeId, setSelectedEtapeId] = useState(etapeActiveId || etapes[0]?.id || null);
    const [activeTab, setActiveTab] = useState('supports');

    useEffect(() => {
        if (!selectedEtapeId && etapes.length > 0) {
            setSelectedEtapeId(etapes[0].id);
        }
    }, [etapes]);

    const etapeCourante = etapes.find((e) => e.id === selectedEtapeId) || etapes[0] || null;
    const prochainOrdre =
        etapes.length > 0 ? Math.max(...etapes.map((e) => Number(e.ordre || 0))) + 1 : 1;

    const [newEtape, setNewEtape] = useState({
        libelle: '',
        moyenne_debloquee: 7.0,
        ordre: prochainOrdre,
    });
    const [editEtape, setEditEtape] = useState(null);

    useEffect(() => {
        setNewEtape((prev) => ({ ...prev, ordre: prochainOrdre }));
    }, [prochainOrdre]);

    const creerEtape = (e) => {
        e.preventDefault();
        router.post(route('rh.onboarding.etapes.store'), newEtape, {
            preserveScroll: true,
            onSuccess: () =>
                setNewEtape({ libelle: '', moyenne_debloquee: 7.0, ordre: prochainOrdre + 1 }),
        });
    };

    const enregistrerEditEtape = (e) => {
        e.preventDefault();
        if (!editEtape) return;
        router.put(route('rh.onboarding.etapes.update', editEtape.id), editEtape, {
            preserveScroll: true,
            onSuccess: () => setEditEtape(null),
        });
    };

    const supprimerEtape = (etape) => {
        if (!confirm(`Supprimer l'étape « ${etape.libelle} » et tout son contenu ?`)) return;
        router.delete(route('rh.onboarding.etapes.destroy', etape.id), {
            preserveScroll: true,
            onSuccess: () => setSelectedEtapeId(null),
        });
    };

    return (
        <AuthenticatedLayout>
            <Head title="Gestion RH Onboarding - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                <div className="border-b border-slate-200 pb-4">
                    <h1 className="text-xl font-bold text-phaos-navy">
                        Gestion du Parcours Onboarding (RH)
                    </h1>
                    <p className="text-xs text-slate-500">
                        Ordonnez les étapes, gérez les points/supports et configurez les quizz chronométrés.
                    </p>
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

                {Object.keys(errors || {}).length > 0 && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs space-y-1">
                        {Object.values(errors).map((err, i) => (
                            <p key={i}>• {err}</p>
                        ))}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                    <div className="space-y-4">
                        <div className="phaos-card space-y-2">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                                Étapes ({etapes.length})
                            </h2>

                            {etapes.length === 0 ? (
                                <p className="text-xs text-slate-500 py-2">Aucune étape créée.</p>
                            ) : (
                                <div className="space-y-1.5">
                                    {etapes.map((etape) => {
                                        const active = etapeCourante?.id === etape.id;
                                        return (
                                            <button
                                                key={etape.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedEtapeId(etape.id);
                                                    setEditEtape(null);
                                                }}
                                                className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                                                    active
                                                        ? 'bg-[#FFF7ED] border-[#004B87] text-phaos-navy font-bold shadow-sm'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="text-[10px] uppercase opacity-75">
                                                    Ordre #{etape.ordre} • Seuil {etape.moyenne_debloquee}/10
                                                </div>
                                                <div className="line-clamp-1">{etape.libelle}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <form onSubmit={creerEtape} className="phaos-card space-y-3">
                            <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                                Nouvelle étape
                            </h3>

                            <div>
                                <label className="phaos-label">Libellé *</label>
                                <input
                                    type="text"
                                    className="phaos-input text-xs"
                                    placeholder="Ex. Étape 4 : Outils Métiers"
                                    value={newEtape.libelle}
                                    onChange={(e) => setNewEtape({ ...newEtape, libelle: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="phaos-label">Ordre *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        className="phaos-input text-xs"
                                        value={newEtape.ordre}
                                        onChange={(e) =>
                                            setNewEtape({ ...newEtape, ordre: Number(e.target.value || 1) })
                                        }
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="phaos-label">Moyenne (/10) *</label>
                                    <input
                                        type="number"
                                        step="0.5"
                                        min="5"
                                        max="9.9"
                                        className="phaos-input text-xs"
                                        value={newEtape.moyenne_debloquee}
                                        onChange={(e) =>
                                            setNewEtape({ ...newEtape, moyenne_debloquee: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="phaos-btn-primary w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold"
                            >
                                <Plus size={14} />
                                <span>Ajouter l'étape</span>
                            </button>
                        </form>
                    </div>

                    {etapeCourante && (
                        <div className="lg:col-span-3 space-y-6">
                            <div className="phaos-card">
                                {editEtape ? (
                                    <form onSubmit={enregistrerEditEtape} className="space-y-3">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                            <div className="md:col-span-2">
                                                <label className="phaos-label">Libellé de l'étape</label>
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs"
                                                    value={editEtape.libelle}
                                                    onChange={(e) =>
                                                        setEditEtape({ ...editEtape, libelle: e.target.value })
                                                    }
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="phaos-label">Ordre</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    className="phaos-input text-xs"
                                                    value={editEtape.ordre}
                                                    onChange={(e) =>
                                                        setEditEtape({
                                                            ...editEtape,
                                                            ordre: Number(e.target.value || 1),
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="phaos-label">Moyenne (/10)</label>
                                                <input
                                                    type="number"
                                                    step="0.5"
                                                    min="5"
                                                    max="9.9"
                                                    className="phaos-input text-xs"
                                                    value={editEtape.moyenne_debloquee}
                                                    onChange={(e) =>
                                                        setEditEtape({
                                                            ...editEtape,
                                                            moyenne_debloquee: e.target.value,
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setEditEtape(null)}
                                                className="px-3 py-1.5 rounded-lg border text-xs font-semibold text-slate-600"
                                            >
                                                Annuler
                                            </button>
                                            <button type="submit" className="phaos-btn-primary text-xs font-bold">
                                                Enregistrer
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-base font-bold text-phaos-navy">
                                                Ordre #{etapeCourante.ordre} — {etapeCourante.libelle}
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                Seuil : <strong>{etapeCourante.moyenne_debloquee}/10</strong> •{' '}
                                                {(etapeCourante.documents_onboarding || []).length} point(s) •{' '}
                                                {(etapeCourante.questions || []).length} question(s)
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditEtape({
                                                        id: etapeCourante.id,
                                                        libelle: etapeCourante.libelle,
                                                        moyenne_debloquee: etapeCourante.moyenne_debloquee,
                                                        ordre: etapeCourante.ordre,
                                                    })
                                                }
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold"
                                            >
                                                <Pencil size={13} /> Modifier
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => supprimerEtape(etapeCourante)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold"
                                            >
                                                <Trash2 size={13} /> Supprimer
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200 w-fit">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('supports')}
                                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                                        activeTab === 'supports'
                                            ? 'bg-white text-phaos-navy shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <FileText size={15} />
                                    <span>
                                        Points & Supports ({(etapeCourante.documents_onboarding || []).length})
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('quizz')}
                                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                                        activeTab === 'quizz'
                                            ? 'bg-white text-phaos-navy shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <HelpCircle size={15} />
                                    <span>Quizz & Réponses ({(etapeCourante.questions || []).length})</span>
                                </button>
                            </div>

                            {activeTab === 'supports' ? (
                                <PointsSupportsTab key={etapeCourante.id} etapeCourante={etapeCourante} />
                            ) : (
                                <QuizzTab key={etapeCourante.id} etapeCourante={etapeCourante} />
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
