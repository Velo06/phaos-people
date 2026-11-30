import React, { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Clock,
    ExternalLink,
    FileText,
    HelpCircle,
    Link2,
    Pencil,
    Plus,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function GestionOnboarding({ etapes = [], etapeActiveId }) {
    const { flash, errors } = usePage().props;

    const [selectedEtapeId, setSelectedEtapeId] = useState(etapeActiveId || etapes[0]?.id || null);
    const [activeTab, setActiveTab] = useState('supports'); // 'supports' | 'quizz'

    useEffect(() => {
        if (!selectedEtapeId && etapes.length > 0) {
            setSelectedEtapeId(etapes[0].id);
        }
    }, [etapes]);

    const etapeCourante = etapes.find((e) => e.id === selectedEtapeId) || etapes[0] || null;

    // ==================== ÉTAPE ====================
    const [newEtape, setNewEtape] = useState({ libelle: '', moyenne_debloquee: 7.0 });
    const [editEtape, setEditEtape] = useState(null);

    const creerEtape = (e) => {
        e.preventDefault();
        router.post(route('rh.onboarding.etapes.store'), newEtape, {
            preserveScroll: true,
            onSuccess: () => setNewEtape({ libelle: '', moyenne_debloquee: 7.0 }),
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

    // ==================== POINTS & SUPPORTS ====================
    const [pointForm, setPointForm] = useState({
        titre: '',
        description: '',
        fichiers: [],
        lien: '',
    });
    const [editingPoint, setEditingPoint] = useState(null);
    const [ajoutSupportDocId, setAjoutSupportDocId] = useState(null);
    const [nouveauSupport, setNouveauSupport] = useState({
        type_support: 'fichier',
        fichier: null,
        lien: '',
    });

    const creerPoint = (e) => {
        e.preventDefault();
        if (!etapeCourante) return;

        const formData = new FormData();
        formData.append('titre', pointForm.titre);
        formData.append('description', pointForm.description || '');

        (pointForm.fichiers || []).forEach((f, idx) => {
            formData.append(`fichiers[${idx}]`, f);
        });

        if (pointForm.lien && pointForm.lien.trim() !== '') {
            formData.append('liens[0]', pointForm.lien.trim());
        }

        router.post(route('rh.onboarding.points.store', etapeCourante.id), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () =>
                setPointForm({
                    titre: '',
                    description: '',
                    fichiers: [],
                    lien: '',
                }),
        });
    };

    const enregistrerEditPoint = (e) => {
        e.preventDefault();
        if (!editingPoint) return;
        router.put(
            route('rh.onboarding.points.update', editingPoint.id),
            {
                titre: editingPoint.titre,
                description: editingPoint.description,
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingPoint(null),
            }
        );
    };

    const supprimerPoint = (doc) => {
        if (!confirm(`Supprimer le point « ${doc.type_doc?.titre || 'Point'} » et tous ses supports ?`)) return;
        router.delete(route('rh.onboarding.points.destroy', doc.id), {
            preserveScroll: true,
        });
    };

    const ajouterSupportAuPoint = (e, idDocument) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('type_support', nouveauSupport.type_support);

        if (nouveauSupport.type_support === 'fichier' && nouveauSupport.fichier) {
            formData.append('fichier', nouveauSupport.fichier);
        } else {
            formData.append('lien', nouveauSupport.lien || '');
        }

        router.post(route('rh.onboarding.supports.store', idDocument), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setAjoutSupportDocId(null);
                setNouveauSupport({ type_support: 'fichier', fichier: null, lien: '' });
            },
        });
    };

    const supprimerSupport = (sup) => {
        if (!confirm('Supprimer ce support ?')) return;
        router.delete(route('rh.onboarding.supports.destroy', sup.id), {
            preserveScroll: true,
        });
    };

    // ==================== QUESTIONS & RÉPONSES QUIZZ ====================
    const questionVide = () => ({
        id: null,
        question: '',
        duree_secondes: 10,
        reponses: [
            { id: null, reponse: '', note: 10 },
            { id: null, reponse: '', note: 0 },
        ],
    });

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
        router.delete(route('rh.onboarding.questions.destroy', q.id), {
            preserveScroll: true,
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
                        Configurez les étapes d'intégration, les points thématiques, les supports et les quizz chronométrés.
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
                    {/* ==================== COLONNE GAUCHE : ÉTAPES ==================== */}
                    <div className="space-y-4">
                        <div className="phaos-card space-y-2">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                                Étapes ({etapes.length})
                            </h2>

                            {etapes.length === 0 ? (
                                <p className="text-xs text-slate-500 py-2">Aucune étape créée.</p>
                            ) : (
                                <div className="space-y-1.5">
                                    {etapes.map((etape, idx) => {
                                        const active = etapeCourante?.id === etape.id;
                                        return (
                                            <button
                                                key={etape.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedEtapeId(etape.id);
                                                    setEditEtape(null);
                                                    setQuestionForm(questionVide());
                                                }}
                                                className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                                                    active
                                                        ? 'bg-sky-50 border-[#004B87] text-phaos-navy font-bold shadow-sm'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="text-[10px] uppercase opacity-75">
                                                    Étape {idx + 1} • Seuil {etape.moyenne_debloquee}/10
                                                </div>
                                                <div className="line-clamp-1">{etape.libelle}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Nouvelle étape */}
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

                            <div>
                                <label className="phaos-label">Moyenne requise (/10) *</label>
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

                            <button
                                type="submit"
                                className="phaos-btn-primary w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold"
                            >
                                <Plus size={14} />
                                <span>Ajouter l'étape</span>
                            </button>
                        </form>
                    </div>

                    {/* ==================== COLONNE DROITE : CONTENU DE L'ÉTAPE ==================== */}
                    {etapeCourante && (
                        <div className="lg:col-span-3 space-y-6">
                            {/* En-tête & édition de l'étape */}
                            <div className="phaos-card">
                                {editEtape ? (
                                    <form onSubmit={enregistrerEditEtape} className="space-y-3">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                                                <label className="phaos-label">Moyenne requise (/10)</label>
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
                                                {etapeCourante.libelle}
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                Seuil de validation :{' '}
                                                <strong>{etapeCourante.moyenne_debloquee}/10</strong> •{' '}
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

                            {/* Onglets Supports vs Quizz */}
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

                            {/* ==================== ONGLET POINTS & SUPPORTS ==================== */}
                            {activeTab === 'supports' && (
                                <div className="space-y-6">
                                    {/* Formulaire d'ajout d'un point avec supports */}
                                    <form onSubmit={creerPoint} className="phaos-card space-y-4">
                                        <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                                            Ajouter un point & ses supports à cette étape
                                        </h3>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="phaos-label">Titre du point *</label>
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs"
                                                    placeholder="Ex. Présentation du cabinet, Organigramme..."
                                                    value={pointForm.titre}
                                                    onChange={(e) =>
                                                        setPointForm({ ...pointForm, titre: e.target.value })
                                                    }
                                                    required
                                                />
                                            </div>
                                            {/* <div>
                                                <label className="phaos-label">Lien externe optionnel (URL)</label>
                                                <input
                                                    type="url"
                                                    className="phaos-input text-xs"
                                                    placeholder="https://..."
                                                    value={pointForm.lien}
                                                    onChange={(e) =>
                                                        setPointForm({ ...pointForm, lien: e.target.value })
                                                    }
                                                />
                                            </div> */}
                                        </div>

                                        <div>
                                            <label className="phaos-label">Description</label>
                                            <textarea
                                                rows={2}
                                                className="phaos-input text-xs"
                                                placeholder="Résumé du contenu de ce point..."
                                                value={pointForm.description}
                                                onChange={(e) =>
                                                    setPointForm({ ...pointForm, description: e.target.value })
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label className="phaos-label">
                                                Fichiers supports (PDF, Word, Excel, PowerPoint, Images — sélection multiple possible)
                                            </label>
                                            <input
                                                type="file"
                                                multiple
                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                                                onChange={(e) =>
                                                    setPointForm({
                                                        ...pointForm,
                                                        fichiers: Array.from(e.target.files || []),
                                                    })
                                                }
                                                className="block w-full text-xs text-slate-600"
                                            />
                                        </div>

                                        <div className="flex justify-end">
                                            <button
                                                type="submit"
                                                className="phaos-btn-primary inline-flex items-center gap-1.5 text-xs font-bold"
                                            >
                                                <Plus size={14} />
                                                <span>Enregistrer le point</span>
                                            </button>
                                        </div>
                                    </form>

                                    {/* Liste des points existants */}
                                    <div className="space-y-4">
                                        {(etapeCourante.documents_onboarding || []).map((doc, idx) => (
                                            <div key={doc.id} className="phaos-card space-y-3">
                                                {editingPoint?.id === doc.id ? (
                                                    <form onSubmit={enregistrerEditPoint} className="space-y-3">
                                                        <input
                                                            type="text"
                                                            className="phaos-input text-xs font-bold"
                                                            value={editingPoint.titre}
                                                            onChange={(e) =>
                                                                setEditingPoint({
                                                                    ...editingPoint,
                                                                    titre: e.target.value,
                                                                })
                                                            }
                                                            required
                                                        />
                                                        <textarea
                                                            rows={2}
                                                            className="phaos-input text-xs"
                                                            value={editingPoint.description}
                                                            onChange={(e) =>
                                                                setEditingPoint({
                                                                    ...editingPoint,
                                                                    description: e.target.value,
                                                                })
                                                            }
                                                        />
                                                        <div className="flex justify-end gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingPoint(null)}
                                                                className="px-3 py-1 rounded border text-xs"
                                                            >
                                                                Annuler
                                                            </button>
                                                            <button
                                                                type="submit"
                                                                className="phaos-btn-primary text-xs font-bold"
                                                            >
                                                                Enregistrer
                                                            </button>
                                                        </div>
                                                    </form>
                                                ) : (
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <div>
                                                            <h4 className="text-sm font-bold text-slate-800">
                                                                {idx + 1}. {doc.type_doc?.titre}
                                                            </h4>
                                                            {doc.type_doc?.description && (
                                                                <p className="text-xs text-slate-600 mt-0.5">
                                                                    {doc.type_doc.description}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setAjoutSupportDocId(
                                                                        ajoutSupportDocId === doc.id ? null : doc.id
                                                                    )
                                                                }
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#004B87] hover:underline"
                                                            >
                                                                <Plus size={13} /> Support
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setEditingPoint({
                                                                        id: doc.id,
                                                                        titre: doc.type_doc?.titre || '',
                                                                        description: doc.type_doc?.description || '',
                                                                    })
                                                                }
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700"
                                                            >
                                                                <Pencil size={13} /> Éditer
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => supprimerPoint(doc)}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                                                            >
                                                                <Trash2 size={13} /> Supprimer
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Ajout rapide d'un support supplémentaire à ce point */}
                                                {ajoutSupportDocId === doc.id && (
                                                    <form
                                                        onSubmit={(e) => ajouterSupportAuPoint(e, doc.id)}
                                                        className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3"
                                                    >
                                                        <select
                                                            className="phaos-input text-xs w-36"
                                                            value={nouveauSupport.type_support}
                                                            onChange={(e) =>
                                                                setNouveauSupport({
                                                                    ...nouveauSupport,
                                                                    type_support: e.target.value,
                                                                })
                                                            }
                                                        >
                                                            <option value="fichier">Fichier</option>
                                                            <option value="lien">Lien URL</option>
                                                        </select>

                                                        {nouveauSupport.type_support === 'fichier' ? (
                                                            <input
                                                                type="file"
                                                                required
                                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                                                                onChange={(e) =>
                                                                    setNouveauSupport({
                                                                        ...nouveauSupport,
                                                                        fichier: e.target.files?.[0] || null,
                                                                    })
                                                                }
                                                                className="text-xs"
                                                            />
                                                        ) : (
                                                            <input
                                                                type="url"
                                                                required
                                                                placeholder="https://..."
                                                                value={nouveauSupport.lien}
                                                                onChange={(e) =>
                                                                    setNouveauSupport({
                                                                        ...nouveauSupport,
                                                                        lien: e.target.value,
                                                                    })
                                                                }
                                                                className="phaos-input text-xs flex-1"
                                                            />
                                                        )}

                                                        <button
                                                            type="submit"
                                                            className="phaos-btn-primary text-xs font-bold py-1.5 px-3"
                                                        >
                                                            Ajouter
                                                        </button>
                                                    </form>
                                                )}

                                                {/* Liste des supports rattachés */}
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {(doc.supports || []).map((sup, sIdx) => {
                                                        const estLien = sup.support.startsWith('http');
                                                        const url = estLien
                                                            ? sup.support
                                                            : `/storage/${sup.support.replace(/^\/+/, '')}`;
                                                        return (
                                                            <div
                                                                key={sup.id}
                                                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                                                            >
                                                                <a
                                                                    href={url}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex items-center gap-1 font-semibold text-[#004B87] hover:underline"
                                                                >
                                                                    {estLien ? (
                                                                        <Link2 size={13} />
                                                                    ) : (
                                                                        <Upload size={13} />
                                                                    )}
                                                                    <span>
                                                                        Support {sIdx + 1} (
                                                                        {sup.support.split('/').pop()})
                                                                    </span>
                                                                    <ExternalLink size={12} />
                                                                </a>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => supprimerSupport(sup)}
                                                                    className="text-red-500 hover:text-red-700"
                                                                    title="Supprimer ce support"
                                                                >
                                                                    <X size={13} />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* ==================== ONGLET QUIZZ & RÉPONSES ==================== */}
                            {activeTab === 'quizz' && (
                                <div className="space-y-6">
                                    {/* Formulaire Question + Timer + Réponses */}
                                    <form onSubmit={soumettreQuestion} className="phaos-card space-y-4">
                                        <div className="flex items-center justify-between border-b pb-2">
                                            <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                                {questionForm.id
                                                    ? 'Modifier la question'
                                                    : 'Ajouter une question au quizz'}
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
                                                    onChange={(e) =>
                                                        setQuestionForm({ ...questionForm, question: e.target.value })
                                                    }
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

                                        {/* Choix de réponses */}
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="phaos-label mb-0">
                                                    Choix de réponses (indiquez la note en points, ex. 10 = bonne réponse, 0 = fausse)
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={ajouterChoixReponse}
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-[#004B87] hover:underline"
                                                >
                                                    <Plus size={13} /> Ajouter un choix
                                                </button>
                                            </div>

                                            {questionForm.reponses.map((rep, idx) => (
                                                <div key={idx} className="flex items-center gap-2">
                                                    <input
                                                        type="text"
                                                        className="phaos-input text-xs flex-1"
                                                        placeholder={`Réponse ${idx + 1}`}
                                                        value={rep.reponse}
                                                        onChange={(e) =>
                                                            majChoixReponse(idx, 'reponse', e.target.value)
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        className="phaos-input text-xs w-24"
                                                        title="Note / points attribués"
                                                        value={rep.note}
                                                        onChange={(e) =>
                                                            majChoixReponse(idx, 'note', Number(e.target.value || 0))
                                                        }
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
                                                <span>
                                                    {questionForm.id
                                                        ? 'Mettre à jour la question'
                                                        : 'Ajouter la question'}
                                                </span>
                                            </button>
                                        </div>
                                    </form>

                                    {/* Liste des questions existantes */}
                                    <div className="space-y-4">
                                        {(etapeCourante.questions || []).map((q, qIdx) => (
                                            <div key={q.id} className="phaos-card space-y-3">
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-bold text-slate-800">
                                                                {qIdx + 1}. {q.question}
                                                            </span>
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-[#004B87]">
                                                                <Clock size={12} /> {q.duree_secondes}s
                                                            </span>
                                                        </div>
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
                                                        <div
                                                            key={rep.id}
                                                            className="flex items-center justify-between text-xs py-1"
                                                        >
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
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
