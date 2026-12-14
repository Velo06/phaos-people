import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { ExternalLink, Link2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';

export default function PointsSupportsTab({ etapeCourante }) {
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
            onSuccess: () => setPointForm({ titre: '', description: '', fichiers: [], lien: '' }),
        });
    };

    const enregistrerEditPoint = (e) => {
        e.preventDefault();
        if (!editingPoint) return;
        router.put(
            route('rh.onboarding.points.update', editingPoint.id),
            { titre: editingPoint.titre, description: editingPoint.description },
            { preserveScroll: true, onSuccess: () => setEditingPoint(null) }
        );
    };

    const supprimerPoint = (doc) => {
        if (!confirm(`Supprimer le point « ${doc.type_doc?.titre || 'Point'} » et tous ses supports ?`)) return;
        router.delete(route('rh.onboarding.points.destroy', doc.id), { preserveScroll: true });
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
        router.delete(route('rh.onboarding.supports.destroy', sup.id), { preserveScroll: true });
    };

    return (
        <div className="space-y-6">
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
                            onChange={(e) => setPointForm({ ...pointForm, titre: e.target.value })}
                            required
                        />
                    </div>
                </div>

                <div>
                    <label className="phaos-label">Description</label>
                    <textarea
                        rows={2}
                        className="phaos-input text-xs"
                        placeholder="Résumé du contenu de ce point..."
                        value={pointForm.description}
                        onChange={(e) => setPointForm({ ...pointForm, description: e.target.value })}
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
                            setPointForm({ ...pointForm, fichiers: Array.from(e.target.files || []) })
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

            <div className="space-y-4">
                {(etapeCourante.documents_onboarding || []).map((doc, idx) => (
                    <div key={doc.id} className="phaos-card space-y-3">
                        {editingPoint?.id === doc.id ? (
                            <form onSubmit={enregistrerEditPoint} className="space-y-3">
                                <input
                                    type="text"
                                    className="phaos-input text-xs font-bold"
                                    value={editingPoint.titre}
                                    onChange={(e) => setEditingPoint({ ...editingPoint, titre: e.target.value })}
                                    required
                                />
                                <textarea
                                    rows={2}
                                    className="phaos-input text-xs"
                                    value={editingPoint.description}
                                    onChange={(e) => setEditingPoint({ ...editingPoint, description: e.target.value })}
                                />
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingPoint(null)}
                                        className="px-3 py-1 rounded border text-xs"
                                    >
                                        Annuler
                                    </button>
                                    <button type="submit" className="phaos-btn-primary text-xs font-bold">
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
                                        <p className="text-xs text-slate-600 mt-0.5">{doc.type_doc.description}</p>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAjoutSupportDocId(ajoutSupportDocId === doc.id ? null : doc.id)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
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

                        {ajoutSupportDocId === doc.id && (
                            <form
                                onSubmit={(e) => ajouterSupportAuPoint(e, doc.id)}
                                className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3"
                            >
                                <select
                                    className="phaos-input text-xs w-36"
                                    value={nouveauSupport.type_support}
                                    onChange={(e) =>
                                        setNouveauSupport({ ...nouveauSupport, type_support: e.target.value })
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
                                            setNouveauSupport({ ...nouveauSupport, lien: e.target.value })
                                        }
                                        className="phaos-input text-xs flex-1"
                                    />
                                )}

                                <button type="submit" className="phaos-btn-primary text-xs font-bold py-1.5 px-3">
                                    Ajouter
                                </button>
                            </form>
                        )}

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
                                            className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
                                        >
                                            {estLien ? <Link2 size={13} /> : <Upload size={13} />}
                                            <span>
                                                Support {sIdx + 1} ({sup.support.split('/').pop()})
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
    );
}
