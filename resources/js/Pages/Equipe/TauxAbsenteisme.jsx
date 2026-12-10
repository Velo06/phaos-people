import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Calendar } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function TauxAbsenteisme({
    moisSelectionne = '',
    moisLibelle = '',
    synthese = {},
    repartitionTypes = [],
    collaborateurs = [],
}) {
    const changerMois = (nouveauMois) => {
        if (!nouveauMois) return;
        router.get(
            route('equipe.absenteisme'),
            { mois: nouveauMois },
            { preserveScroll: true }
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

                    <div className="flex items-center gap-2">
                        <Calendar size={15} className="text-slate-500" />
                        <input
                            type="month"
                            className="phaos-input text-xs w-44"
                            value={moisSelectionne}
                            onChange={(e) => changerMois(e.target.value)}
                        />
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
                                className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-orange-600 font-semibold"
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
