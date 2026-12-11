import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Calendar, Filter, RotateCcw } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function TauxAbsenteisme({
    moisSelectionne = '',
    moisLibelle = '',
    filtres = {},
    typesAbsence = [],
    typesPermission = [],
    synthese = {},
    repartitionTypes = [],
    collaborateurs = [],
}) {
    const moisCourant = new Date().toISOString().slice(0, 7);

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
        (moisSelectionne && moisSelectionne !== moisCourant) ||
            filtres.type_absence_id ||
            filtres.type_permission_id
    );

    const appliquerFiltres = (nouveauxFiltres) => {
        router.get(
            route('equipe.absenteisme'),
            {
                mois: nouveauxFiltres.mois ?? moisSelectionne,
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
            mois: moisSelectionne,
            type_absence_id: nouvelId,
            type_permission_id: estPerm ? filtres.type_permission_id : '',
        });
    };

    const reinitialiserFiltres = () => {
        router.get(
            route('equipe.absenteisme'),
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

    return (
        <AuthenticatedLayout>
            <Head title="Taux d'Absentéisme Équipe - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <Link
                            href={route('dashboard.chef')}
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
                        >
                            <ArrowLeft size={13} />
                            <span>Retour au tableau de bord</span>
                        </Link>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Analyse du Taux d'Absentéisme de mon Équipe
                        </h1>
                        <p className="text-xs text-slate-500 capitalize">
                            Période analysée : {moisLibelle} ({synthese.jours_ouvres_mois ?? 0} jours ouvrés)
                        </p>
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
                            <div className="relative flex items-center">
                                <Calendar size={14} className="text-slate-400 mr-2 shrink-0" />
                                <input
                                    type="month"
                                    className="phaos-input text-xs"
                                    value={moisSelectionne}
                                    onChange={(e) => {
                                        if (e.target.value) {
                                            appliquerFiltres({ mois: e.target.value });
                                        }
                                    }}
                                />
                            </div>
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

                {/* Synthèse du mois */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="phaos-card py-3.5 px-4">
                        <div className="text-[11px] font-bold uppercase text-slate-400">
                            Taux d'absentéisme global
                        </div>
                        <div className="text-2xl font-extrabold text-phaos-navy mt-1">
                            {synthese.taux_global ?? 0}%
                        </div>
                    </div>

                    <div className="phaos-card py-3.5 px-4">
                        <div className="text-[11px] font-bold uppercase text-slate-400">
                            Jours d'absence validés
                        </div>
                        <div className="text-2xl font-extrabold text-amber-700 mt-1">
                            {synthese.total_jours_absence ?? 0} j
                        </div>
                    </div>

                    <div className="phaos-card py-3.5 px-4">
                        <div className="text-[11px] font-bold uppercase text-slate-400">
                            Volume théorique équipe
                        </div>
                        <div className="text-2xl font-extrabold text-slate-700 mt-1">
                            {synthese.total_jours_ouvrables ?? 0} j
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

                {/* Détail par collaborateur */}
                <div className="phaos-card p-0 overflow-hidden">
                    {collaborateurs.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-500">
                            Aucun collaborateur rattaché à votre équipe.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Collaborateur</th>
                                        <th className="py-3 px-4 font-bold">Poste & Service</th>
                                        <th className="py-3 px-4 font-bold text-right">Jours ouvrés</th>
                                        <th className="py-3 px-4 font-bold text-right">Jours d'absence</th>
                                        <th className="py-3 px-4 font-bold w-48">Taux individuel</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {collaborateurs.map((c) => (
                                        <tr key={c.id} className="hover:bg-slate-50/70">
                                            <td className="py-3.5 px-4 font-bold text-phaos-navy">
                                                {c.nom_complet}
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-600">
                                                {c.poste} — {c.service}
                                            </td>
                                            <td className="py-3.5 px-4 text-right text-slate-600">
                                                {c.jours_ouvrables} j
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-bold text-slate-800">
                                                {c.jours_absence} j
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${
                                                                c.taux_absenteisme > 20
                                                                    ? 'bg-red-500'
                                                                    : c.taux_absenteisme > 0
                                                                      ? 'bg-amber-500'
                                                                      : 'bg-emerald-500'
                                                            }`}
                                                            style={{
                                                                width: `${Math.min(100, c.taux_absenteisme)}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <span className="font-bold text-slate-800 w-12 text-right">
                                                        {c.taux_absenteisme}%
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}