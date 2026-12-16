import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    Clock,
    ExternalLink,
    Plus,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function DemandesEnCours({ demandes = [] }) {
    const { flash } = usePage().props;

    return (
        <AuthenticatedLayout>
            <Head title="Mes Demandes en Cours - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Mes Demandes d'Absence en Cours
                        </h1>
                        <p className="text-xs text-slate-500">
                            Suivez en temps réel l'étape de validation actuelle de vos demandes soumises.
                        </p>
                    </div>

                    <Link
                        href={route('conges.create')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold w-fit"
                    >
                        <Plus size={15} />
                        <span>Nouvelle demande</span>
                    </Link>

                    <Link
                        href={route('absences.historique')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold w-fit"
                    >
                        <span>Historique</span>
                    </Link>

                    <Link
                        href={route('absences.mes-interims')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold w-fit"
                    >
                        <span>Passation</span>
                    </Link>

                    <Link
                        href={route('absences.calendrier')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold w-fit"
                    >
                        <span>Voir le calendrier</span>
                    </Link>
                </div>

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                <div className="phaos-card p-0 overflow-hidden">
                    {demandes.length === 0 ? (
                        <div className="text-center py-12 text-xs text-slate-500">
                            Vous n'avez aucune demande d'absence en cours de validation.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Type & Détails</th>
                                        <th className="py-3 px-4 font-bold">Période / Durée</th>
                                        <th className="py-3 px-4 font-bold">Intérim & Passation</th>
                                        <th className="py-3 px-4 font-bold">Statut & Étape courante</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {demandes.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70 align-top">
                                            {/* Type & Détails */}
                                            <td className="py-3.5 px-4 max-w-xs space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-slate-800">
                                                        {d.type_absence}
                                                        {d.type_permission ? ` — ${d.type_permission}` : ''}
                                                    </span>
                                                    {d.hors_delai && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                                                            <AlertTriangle size={11} />
                                                            En retard
                                                        </span>
                                                    )}
                                                </div>

                                                {d.motif && (
                                                    <p className="text-[11px] text-slate-600 line-clamp-2" title={d.motif}>
                                                        {d.motif}
                                                    </p>
                                                )}

                                                {d.piece_jointe && (
                                                    <a
                                                        href={`/storage/${d.piece_jointe.replace(/^\/+/, '')}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                                                    >
                                                        <span>Justificatif</span>
                                                        <ExternalLink size={11} />
                                                    </a>
                                                )}
                                            </td>

                                            {/* Période & Durée */}
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1 text-slate-700">
                                                    <Calendar size={12} className="text-slate-400" />
                                                    <span>
                                                        Du <strong>{d.date_debut}</strong> au <strong>{d.date_fin}</strong>
                                                    </span>
                                                </div>
                                                {d.heure_debut && d.heure_fin && (
                                                    <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                                                        {d.heure_debut} - {d.heure_fin}
                                                    </div>
                                                )}
                                                <div>
                                                    <span className="mt-1 inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">
                                                        {d.nombre_jours} jour(s)
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Intérim & Passation */}
                                            <td className="py-3.5 px-4 max-w-xs space-y-1">
                                                <div className="text-slate-700">
                                                    <span className="text-slate-400">Intérim : </span>
                                                    <strong>{d.interim || '—'}</strong>
                                                </div>
                                                <div className="text-slate-600 text-[11px]">
                                                    <span className="text-slate-400">Passation : </span>
                                                    {d.passation || '—'}
                                                </div>
                                            </td>

                                            {/* Statut & Étape */}
                                            <td className="py-3.5 px-4">
                                                <div className="space-y-1">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                                            d.statut_code === 'EN_COURS'
                                                                ? 'bg-[#FFEDD5] text-sky-800 border border-[#FED7AA]'
                                                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                        }`}
                                                    >
                                                        <Clock size={12} />
                                                        {d.statut_libelle}
                                                    </span>
                                                    {d.etape_courante && (
                                                        <div className="text-[11px] text-slate-600 font-medium">
                                                            Étape {d.etape_courante.ordre} : {d.etape_courante.libelle}
                                                        </div>
                                                    )}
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
