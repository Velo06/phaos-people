import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Filter, RotateCcw } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function TauxAbsenteisme({
    filtres = {},
    departements = [],
    typesAbsence = [],
    typesPermission = [],
    resume = {},
    collaborateurs = [],
}) {
    const selectedTypeAbsence = typesAbsence.find(
        (t) => String(t.id) === String(filtres.type_absence_id || '')
    );

    const isPermissionSelected = Boolean(
        selectedTypeAbsence &&
            (String(selectedTypeAbsence.code || '').toUpperCase() === 'PERMISSION' ||
                String(selectedTypeAbsence.libelle || '')
                    .toLowerCase()
                    .includes('permission'))
    );

    const appliquerFiltres = (nouveauxFiltres) => {
        router.get(
            route(route().current()),
            {
                mois: nouveauxFiltres.mois ?? filtres.mois,
                departement_id: nouveauxFiltres.departement_id ?? filtres.departement_id,
                type_absence_id: nouveauxFiltres.type_absence_id ?? filtres.type_absence_id,
                type_permission_id: nouveauxFiltres.type_permission_id ?? filtres.type_permission_id,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };
    const moisCourant = new Date().toISOString().slice(0, 7);

    const aDesFiltresActifs = Boolean(
        (filtres.mois && filtres.mois !== moisCourant) ||
            filtres.departement_id ||
            filtres.type_absence_id ||
            filtres.type_permission_id
    );

    const reinitialiserFiltres = () => {
        router.get(
            route(route().current()),
            {
                mois: moisCourant,
                departement_id: '',
                type_absence_id: '',
                type_permission_id: '',
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };

    const handleChangeTypeAbsence = (nouvelId) => {
        const typeTrouve = typesAbsence.find((t) => String(t.id) === String(nouvelId));
        const estPerm = Boolean(
            typeTrouve &&
                (String(typeTrouve.code || '').toUpperCase() === 'PERMISSION' ||
                    String(typeTrouve.libelle || '')
                        .toLowerCase()
                        .includes('permission'))
        );

        appliquerFiltres({
            ...filtres,
            type_absence_id: nouvelId,
            // Réinitialiser le type de permission si on quitte "Permission"
            type_permission_id: estPerm ? filtres.type_permission_id : '',
        });
    };

    return (
        <AuthenticatedLayout>
            <Head title="Analyse du Taux d'Absentéisme" />

            <div className="max-w-6xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-3">
                    <div>
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
                        >
                            <ArrowLeft size={13} />
                            <span>Retour au tableau de bord</span>
                        </Link>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Détail du Taux d'Absentéisme — {resume.mois_libelle}
                        </h1>
                    </div>
                </div>

                {/* Barre de filtres */}
                <div className="phaos-card space-y-3">

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-phaos-navy uppercase tracking-wider">
                            <Filter size={14} className="text-orange-600" />
                            <span>Filtres d'analyse</span>
                        </div>

                        {aDesFiltresActifs && (
                            <button
                                type="button"
                                onClick={reinitialiserFiltres}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold transition-colors"
                            >
                                <RotateCcw size={13} />
                                <span>Réinitialiser les filtres</span>
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Mois */}
                        <div>
                            <label className="phaos-label">Période (Mois)</label>
                            <input
                                type="month"
                                className="phaos-input text-xs"
                                value={filtres.mois || ''}
                                onChange={(e) =>
                                    appliquerFiltres({ ...filtres, mois: e.target.value })
                                }
                            />
                        </div>

                        {/* Département */}
                        <div>
                            <label className="phaos-label">Département</label>
                            <select
                                className="phaos-input text-xs"
                                value={filtres.departement_id || ''}
                                onChange={(e) =>
                                    appliquerFiltres({ ...filtres, departement_id: e.target.value })
                                }
                            >
                                <option value="">Tous les départements</option>
                                {departements.map((dep) => (
                                    <option key={dep.id} value={dep.id}>
                                        {dep.libelle}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Type d'absence */}
                        <div>
                            <label className="phaos-label">Type d'absence</label>
                            <select
                                className="phaos-input text-xs"
                                value={filtres.type_absence_id || ''}
                                onChange={(e) => handleChangeTypeAbsence(e.target.value)}
                            >
                                <option value="">Tous les types d'absence</option>
                                {typesAbsence.map((ta) => (
                                    <option key={ta.id} value={ta.id}>
                                        {ta.libelle}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Sous-filtre conditionnel : Type de permission */}
                        {isPermissionSelected && (
                            <div>
                                <label className="phaos-label text-orange-700">
                                    Type de permission
                                </label>
                                <select
                                    className="phaos-input text-xs border-orange-300 bg-orange-50/40"
                                    value={filtres.type_permission_id || ''}
                                    onChange={(e) =>
                                        appliquerFiltres({
                                            ...filtres,
                                            type_permission_id: e.target.value,
                                        })
                                    }
                                >
                                    <option value="">Toutes les permissions</option>
                                    {typesPermission.map((tp) => (
                                        <option key={tp.id} value={tp.id}>
                                            {tp.libelle}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>

                {/* Indicateurs synthétiques */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="phaos-card">
                        <span className="text-xs text-slate-500">Taux d'absentéisme filtré</span>
                        <div className="text-2xl font-extrabold text-orange-600 mt-1">
                            {resume.taux_global ?? 0} %
                        </div>
                    </div>
                    {/* <div className="phaos-card">
                        <span className="text-xs text-slate-500">Jours d'absence / Ouvrables</span>
                        <div className="text-2xl font-extrabold text-phaos-navy mt-1">
                            {resume.jours_absence_total ?? 0} j{' '}
                            <span className="text-xs font-normal text-slate-400">
                                / {resume.jours_ouvrables_total ?? 0} j
                            </span>
                        </div>
                    </div> */}
                    <div className="phaos-card">
                        <span className="text-xs text-slate-500">Collaborateurs concernés</span>
                        <div className="text-2xl font-extrabold text-phaos-navy mt-1">
                            {resume.collaborateurs_absents ?? 0}
                        </div>
                    </div>
                </div>

                {/* Tableau détaillé par collaborateur */}
                <div className="phaos-card overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                <th className="py-2.5 pr-4">Collaborateur</th>
                                <th className="py-2.5 pr-4">Département</th>
                                <th className="py-2.5 pr-4 text-center">Demandes</th>
                                <th className="py-2.5 pr-4 text-right">Jours d'absence</th>
                                <th className="py-2.5 text-right">Taux</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {collaborateurs.map((c) => (
                                <tr key={c.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 pr-4 font-semibold text-slate-800">
                                        {c.nom_complet}
                                        {c.matricule && (
                                            <span className="ml-2 text-[11px] font-normal text-slate-400">
                                                ({c.matricule})
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-2.5 pr-4 text-slate-600">{c.departement}</td>
                                    <td className="py-2.5 pr-4 text-center text-slate-700">
                                        {c.nb_demandes}
                                    </td>
                                    <td className="py-2.5 pr-4 text-right font-medium text-slate-700">
                                        {c.jours_absence} j
                                    </td>
                                    <td className="py-2.5 text-right">
                                        <span
                                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                                                c.taux > 0
                                                    ? 'bg-orange-50 text-orange-700 border border-orange-200'
                                                    : 'bg-slate-100 text-slate-500'
                                            }`}
                                        >
                                            {c.taux} %
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
