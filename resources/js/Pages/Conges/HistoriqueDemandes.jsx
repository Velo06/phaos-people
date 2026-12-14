import React from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    ExternalLink,
    XCircle,
    ArrowLeft
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function HistoriqueDemandes({ demandes = [] }) {
    return (
        <AuthenticatedLayout>
            <Head title="Historique de mes Absences - PHAOS PEOPLE" />
            <Link
                href={route('absences.en-cours')}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
            >
                <ArrowLeft size={13} />
                <span>Retour</span>
            </Link>
            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="border-b border-slate-200 pb-4">
                    <h1 className="text-xl font-bold text-phaos-navy">
                        Historique de mes Demandes d'Absence
                    </h1>
                    <p className="text-xs text-slate-500">
                        Consultez l'ensemble de vos demandes clôturées (validées ou refusées) et les décisions associées.
                    </p>
                </div>

                <div className="phaos-card p-0 overflow-hidden">
                    {demandes.length === 0 ? (
                        <div className="text-center py-12 text-xs text-slate-500">
                            Aucune ancienne demande validée ou refusée pour le moment.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Type & Détails</th>
                                        <th className="py-3 px-4 font-bold">Période / Durée</th>
                                        <th className="py-3 px-4 font-bold">Intérim & Passation</th>
                                        <th className="py-3 px-4 font-bold">Décision finale</th>
                                        <th className="py-3 px-4 font-bold">Commentaire / Motif décision</th>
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

                                            {/* Décision finale */}
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                {d.statut_code === 'REFUSE' ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
                                                        <XCircle size={12} />
                                                        {d.statut_libelle}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                                        <CheckCircle2 size={12} />
                                                        {d.statut_libelle}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Commentaire */}
                                            <td className="py-3.5 px-4 max-w-xs text-[11px] text-slate-600">
                                                {d.dernier_commentaire || '—'}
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
