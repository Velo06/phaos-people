import React, { useEffect, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    Pencil,
    Plus,
    Trash2,
    X,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function CircuitValidation({
    circuitActif = '',
    circuitsDisponibles = [],
    etapes = [],
    roles = [],
    circuitVerrouille = false,
    nbDemandesEnCours = 0,
}) {
    const { flash, errors } = usePage().props;

    const [editionId, setEditionId] = useState(null);
    const [editForm, setEditForm] = useState({
        libelle: '',
        id_role_responsable: '',
        est_actif: true,
        ordre: 1,
    });

    const { data, setData, post, processing, reset } = useForm({
        circuit: circuitActif,
        libelle: '',
        id_role_responsable: roles[0]?.id ?? '',
        est_actif: true,
        ordre: '',
    });

    useEffect(() => {
        setData('circuit', circuitActif);
    }, [circuitActif]);

    useEffect(() => {
        if (!data.id_role_responsable && roles.length > 0) {
            setData('id_role_responsable', roles[0].id);
        }
    }, [roles]);

    const changerCircuit = (nouveauCircuit) => {
        const code = String(nouveauCircuit || '').trim().toUpperCase();
        if (!code) return;

        setEditionId(null);
        router.get(
            route('admin.circuit-validation.index'),
            { circuit: code },
            { preserveScroll: true }
        );
    };

    const ajouterEtape = (e) => {
        e.preventDefault();
        if (circuitVerrouille) return;

        post(route('admin.circuit-validation.store'), {
            preserveScroll: true,
            onSuccess: () => {
                reset('libelle', 'ordre');
            },
        });
    };

    const demarrerEdition = (etape) => {
        if (circuitVerrouille) return;

        setEditionId(etape.id);
        setEditForm({
            libelle: etape.libelle,
            id_role_responsable: etape.id_role_responsable,
            est_actif: Boolean(etape.est_actif),
            ordre: etape.ordre,
        });
    };

    const annulerEdition = () => {
        setEditionId(null);
    };

    const enregistrerEdition = (id) => {
        if (circuitVerrouille) return;

        router.put(
            route('admin.circuit-validation.update', id),
            editForm,
            {
                preserveScroll: true,
                onSuccess: () => setEditionId(null),
            }
        );
    };

    const supprimerEtape = (etape) => {
        if (circuitVerrouille) return;

        if (!window.confirm(`Supprimer l'étape "${etape.libelle}" (ordre ${etape.ordre}) ?`)) {
            return;
        }

        router.delete(route('admin.circuit-validation.destroy', etape.id), {
            preserveScroll: true,
        });
    };

    const etapesActives = etapes.filter((e) => e.est_actif);

    return (
        <AuthenticatedLayout>
            <Head title="Administration - Circuit de Validation" />

            <div className="max-w-6xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Paramétrage des Circuits de Validation
                        </h1>
                        <p className="text-xs text-slate-500">
                            Définissez l'ordre, le rôle responsable et l'activation des étapes par circuit.
                        </p>
                    </div>

                    {/* Sélecteur dynamique des circuits existants */}
                    <div className="flex flex-wrap items-center gap-2">
                        {circuitsDisponibles.map((c) => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => changerCircuit(c)}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                    circuitActif === c
                                        ? 'bg-phaos-navy text-white border-phaos-navy'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                {c}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Aperçu séquentiel des étapes actives */}
                <div className="phaos-card py-3 px-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-phaos-navy uppercase mr-1">
                        Parcours actif {circuitActif ? `(${circuitActif})` : ''} :
                    </span>
                    {etapesActives.length === 0 ? (
                        <span className="text-amber-700 font-medium">
                            Aucune étape active configurée pour ce circuit.
                        </span>
                    ) : (
                        etapesActives.map((etape, index) => (
                            <React.Fragment key={etape.id}>
                                <span className="px-2.5 py-1 rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-orange-600 font-semibold">
                                    {etape.ordre}. {etape.libelle} ({etape.role_responsable?.libelle ?? `Rôle #${etape.id_role_responsable}`})
                                </span>
                                {index < etapesActives.length - 1 && (
                                    <ArrowRight size={14} className="text-slate-400" />
                                )}
                            </React.Fragment>
                        ))
                    )}
                </div>

                {/* Bandeau de verrouillage si des demandes sont en cours */}
                {circuitVerrouille && (
                    <div className="p-4 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg text-xs font-medium">
                        Circuit verrouillé : <strong>{nbDemandesEnCours} demande(s)</strong> sont actuellement en cours de validation.
                        Vous pourrez modifier ce circuit dès qu'elles seront toutes validées ou refusées.
                    </div>
                )}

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
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold space-y-1">
                        {Object.values(errors).map((err, i) => (
                            <div key={i}>{err}</div>
                        ))}
                    </div>
                )}

                {/* Formulaire d'ajout d'une étape */}
                <form onSubmit={ajouterEtape} className="phaos-card space-y-4">
                    <h2 className="text-sm font-bold text-phaos-navy">
                        Ajouter une étape {circuitActif ? `au circuit ${circuitActif}` : ''}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-2">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Code circuit *
                            </label>
                            <div className="flex gap-1">
                                <input
                                    type="text"
                                    placeholder="Ex. ABSENCE"
                                    disabled={circuitVerrouille}
                                    className="phaos-input text-xs uppercase disabled:opacity-50"
                                    value={data.circuit}
                                    onChange={(e) => setData('circuit', e.target.value.toUpperCase())}
                                    required
                                />
                                {data.circuit && data.circuit !== circuitActif && (
                                    <button
                                        type="button"
                                        onClick={() => changerCircuit(data.circuit)}
                                        className="px-2 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0"
                                        title="Charger ou créer ce circuit"
                                    >
                                        OK
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="md:col-span-1">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Ordre
                            </label>
                            <input
                                type="number"
                                min="1"
                                placeholder="Auto"
                                disabled={circuitVerrouille}
                                className="phaos-input text-xs disabled:opacity-50"
                                value={data.ordre}
                                onChange={(e) => setData('ordre', e.target.value)}
                            />
                        </div>

                        <div className="md:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Libellé de l'étape *
                            </label>
                            <input
                                type="text"
                                placeholder="Ex. Validation Direction Générale"
                                disabled={circuitVerrouille}
                                className="phaos-input text-xs disabled:opacity-50"
                                value={data.libelle}
                                onChange={(e) => setData('libelle', e.target.value)}
                                required
                            />
                        </div>

                        <div className="md:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Rôle responsable *
                            </label>
                            <select
                                disabled={circuitVerrouille}
                                className="phaos-input text-xs disabled:opacity-50"
                                value={data.id_role_responsable}
                                onChange={(e) => setData('id_role_responsable', e.target.value)}
                                required
                            >
                                <option value="">-- Sélectionner --</option>
                                {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.libelle} ({r.code})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-2 flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    disabled={circuitVerrouille}
                                    checked={Boolean(data.est_actif)}
                                    onChange={(e) => setData('est_actif', e.target.checked)}
                                />
                                <span>Actif</span>
                            </label>

                            <button
                                type="submit"
                                disabled={processing || circuitVerrouille}
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] disabled:opacity-50 text-white text-xs font-bold shrink-0"
                            >
                                <Plus size={14} />
                                <span>Ajouter</span>
                            </button>
                        </div>
                    </div>
                </form>

                {/* Tableau des étapes existantes */}
                <div className="phaos-card p-0 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4 font-bold w-20">Ordre</th>
                                    <th className="py-3 px-4 font-bold">Libellé de l'étape</th>
                                    <th className="py-3 px-4 font-bold">Rôle responsable</th>
                                    <th className="py-3 px-4 font-bold w-28">État</th>
                                    <th className="py-3 px-4 font-bold text-right w-40">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {etapes.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center text-slate-500">
                                            Aucune étape enregistrée pour ce circuit.
                                        </td>
                                    </tr>
                                ) : (
                                    etapes.map((etape) => {
                                        const enEdition = editionId === etape.id && !circuitVerrouille;

                                        return (
                                            <tr key={etape.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 font-bold text-phaos-navy">
                                                    {enEdition ? (
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            className="phaos-input text-xs w-16 py-1 px-2"
                                                            value={editForm.ordre}
                                                            onChange={(e) =>
                                                                setEditForm({ ...editForm, ordre: e.target.value })
                                                            }
                                                        />
                                                    ) : (
                                                        <span>#{etape.ordre}</span>
                                                    )}
                                                </td>

                                                <td className="py-3 px-4">
                                                    {enEdition ? (
                                                        <input
                                                            type="text"
                                                            className="phaos-input text-xs py-1 px-2"
                                                            value={editForm.libelle}
                                                            onChange={(e) =>
                                                                setEditForm({ ...editForm, libelle: e.target.value })
                                                            }
                                                        />
                                                    ) : (
                                                        <span className="font-semibold text-slate-800">
                                                            {etape.libelle}
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 px-4">
                                                    {enEdition ? (
                                                        <select
                                                            className="phaos-input text-xs py-1 px-2"
                                                            value={editForm.id_role_responsable}
                                                            onChange={(e) =>
                                                                setEditForm({
                                                                    ...editForm,
                                                                    id_role_responsable: e.target.value,
                                                                })
                                                            }
                                                        >
                                                            {roles.map((r) => (
                                                                <option key={r.id} value={r.id}>
                                                                    {r.libelle} ({r.code})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : (
                                                        <span className="text-slate-700">
                                                            {etape.role_responsable?.libelle ??
                                                                `Rôle #${etape.id_role_responsable}`}
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 px-4">
                                                    {enEdition ? (
                                                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={Boolean(editForm.est_actif)}
                                                                onChange={(e) =>
                                                                    setEditForm({
                                                                        ...editForm,
                                                                        est_actif: e.target.checked,
                                                                    })
                                                                }
                                                            />
                                                            <span>Actif</span>
                                                        </label>
                                                    ) : etape.est_actif ? (
                                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                                                            Actif
                                                        </span>
                                                    ) : (
                                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-600">
                                                            Inactif
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                                    {enEdition ? (
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => enregistrerEdition(etape.id)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                                                            >
                                                                <Check size={13} />
                                                                <span>Enregistrer</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={annulerEdition}
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold"
                                                            >
                                                                <X size={13} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="inline-flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                disabled={circuitVerrouille}
                                                                onClick={() => demarrerEdition(etape)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 border border-amber-200 text-xs font-bold"
                                                            >
                                                                <Pencil size={13} />
                                                                <span>Modifier</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={circuitVerrouille}
                                                                onClick={() => supprimerEtape(etape)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 text-xs font-bold"
                                                            >
                                                                <Trash2 size={13} />
                                                                <span>Supprimer</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
