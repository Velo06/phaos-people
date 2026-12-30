import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Filter, RotateCcw } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import GraphiqueAbsenteisme from '@/Components/GraphiqueAbsenteisme';
import '@/../css/collaborateur.css';

export default function TauxAbsenteisme({
    moisSelectionne = '',
    moisLibelle = '',
    filtres = {},
    typesAbsence = [],
    typesPermission = [],
    synthese = {},
    resume = {},
    repartitionTypes = [],
    collaborateurs = [],
    serieMensuelle = [],
}) {
    const moisCourant = new Date().toISOString().slice(0, 7);
    const moisActif = filtres.mois || moisSelectionne || moisCourant;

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

    const aDesFiltresActifs = Boolean(
        (moisActif && moisActif !== moisCourant) ||
            filtres.type_absence_id ||
            filtres.type_permission_id
    );

    const appliquerFiltres = (nouveauxFiltres) => {
        router.get(
            route(route().current()),
            {
                mois: nouveauxFiltres.mois ?? moisActif,
                type_absence_id: nouveauxFiltres.type_absence_id ?? filtres.type_absence_id ?? '',
                type_permission_id:
                    nouveauxFiltres.type_permission_id ?? filtres.type_permission_id ?? '',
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
            mois: moisActif,
            type_absence_id: nouvelId,
            type_permission_id: estPerm ? filtres.type_permission_id : '',
        });
    };

    const reinitialiserFiltres = () => {
        router.get(
            route(route().current()),
            {
                mois: moisCourant,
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

    const titreMois = resume.mois_libelle ?? moisLibelle ?? '';
    const tauxGlobal = resume.taux_global ?? synthese.taux_global ?? 0;
    const collaborateursAbsents =
        resume.collaborateurs_absents ??
        collaborateurs.filter(
            (c) => Number(c.taux ?? c.taux_absenteisme ?? c.jours_absence ?? 0) > 0
        ).length;

    return (
        <AuthenticatedLayout>
            <Head title="Analyse du Taux d'Absentéisme — Équipe" />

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
                        <h1 className="text-xl font-bold text-phaos-navy capitalize">
                            Détail du Taux d'Absentéisme de mon Équipe
                            {titreMois ? ` — ${titreMois}` : ''}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {/* Mois */}
                        <div>
                            <label className="phaos-label">Période (Mois)</label>
                            <input
                                type="month"
                                className="phaos-input text-xs"
                                value={moisActif}
                                onChange={(e) => {
                                    if (e.target.value) {
                                        appliquerFiltres({ mois: e.target.value });
                                    }
                                }}
                            />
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="phaos-card">
                        <span className="text-xs text-slate-500">Taux d'absentéisme filtré</span>
                        <div className="text-2xl font-extrabold text-orange-600 mt-1">
                            {tauxGlobal} %
                        </div>
                    </div>
                    <div className="phaos-card">
                        <span className="text-xs text-slate-500">Collaborateurs concernés</span>
                        <div className="text-2xl font-extrabold text-phaos-navy mt-1">
                            {collaborateursAbsents}
                        </div>
                    </div>
                </div>

                {/* Répartition par type d'absence */}
                {repartitionTypes.length > 0 && (
                    <div className="phaos-card py-3.5 px-4 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-phaos-navy mr-1">
                            Répartition par type :
                        </span>
                        {repartitionTypes.map((item, idx) => (
                            <span
                                key={idx}
                                className="px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-semibold"
                            >
                                {item.type} : <strong>{item.jours} j</strong>
                            </span>
                        ))}
                    </div>
                )}

                {/* Graphique 12 mois */}
                <GraphiqueAbsenteisme
                    serie={serieMensuelle}
                    moisActif={moisActif}
                    onSelectMois={(nouveauMois) => appliquerFiltres({ mois: nouveauMois })}
                />

                {/* Tableau détaillé par collaborateur */}
                <div className="phaos-card overflow-x-auto">
                    {collaborateurs.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-500">
                            Aucun collaborateur rattaché à votre équipe.
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                    <th className="py-2.5 pr-4">Collaborateur</th>
                                    <th className="py-2.5 pr-4">Département</th>
                                    <th className="py-2.5 text-right">Taux</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {collaborateurs.map((c) => {
                                    const tauxCollab = c.taux ?? c.taux_absenteisme ?? 0;
                                    const departementCollab = c.departement ?? c.service ?? '—';

                                    return (
                                        <tr key={c.id} className="hover:bg-slate-50/70">
                                            <td className="py-2.5 pr-4 font-semibold text-slate-800">
                                                {c.nom_complet}
                                                {c.matricule && (
                                                    <span className="ml-2 text-[11px] font-normal text-slate-400">
                                                        ({c.matricule})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-4 text-slate-600">
                                                {departementCollab}
                                            </td>
                                            <td className="py-2.5 text-right">
                                                <span
                                                    className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                                                        Number(tauxCollab) > 0
                                                            ? 'bg-orange-50 text-orange-700 border border-orange-200'
                                                            : 'bg-slate-100 text-slate-500'
                                                    }`}
                                                >
                                                    {tauxCollab} %
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
