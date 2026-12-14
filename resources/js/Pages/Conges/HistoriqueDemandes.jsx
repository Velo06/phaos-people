import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    ExternalLink,
    XCircle,
    ArrowLeft,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function HistoriqueDemandes({ demandes = [], interims = [] }) {
    const [recherche, setRecherche] = useState('');
    const [filtreInterim, setFiltreInterim] = useState('');
    const [dateMin, setDateMin] = useState('');
    const [dateMax, setDateMax] = useState('');

    const optionsInterim = useMemo(() => {
        if (interims.length > 0) return interims;
        return [
            ...new Set(
                demandes
                    .map((d) => (d.interim ? d.interim.trim() : ''))
                    .filter(Boolean)
            ),
        ].sort();
    }, [demandes, interims]);

    const demandesFiltrees = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return demandes.filter((d) => {
            if (filtreInterim && (d.interim || '').trim() !== filtreInterim) {
                return false;
            }

            // Filtre par période (chevauchement avec [date_debut, date_fin])
            const debut = d.date_debut || '';
            const fin = d.date_fin || d.date_debut || '';

            if (dateMin && fin && fin < dateMin) {
                return false;
            }
            if (dateMax && debut && debut > dateMax) {
                return false;
            }

            if (!terme) return true;

            const champsRecherche = [
                d.type_absence,
                d.type_permission,
                d.motif,
                d.passation,
                d.interim,
                d.statut_libelle,
                d.dernier_commentaire,
                d.date_debut,
                d.date_fin,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return champsRecherche.includes(terme);
        });
    }, [demandes, recherche, filtreInterim, dateMin, dateMax]);

    const aFiltresActifs = Boolean(
        recherche.trim() || filtreInterim || dateMin || dateMax
    );

    const reinitialiserFiltres = () => {
        setRecherche('');
        setFiltreInterim('');
        setDateMin('');
        setDateMax('');
    };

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
                <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Historique de mes Demandes d'Absence
                        </h1>
                        <p className="text-xs text-slate-500">
                            Consultez l'ensemble de vos demandes clôturées (validées ou refusées) et les décisions associées.
                        </p>
                    </div>
                    <div className="text-xs font-semibold text-slate-500">
                        {demandesFiltrees.length} / {demandes.length} demande(s) affichée(s)
                    </div>
                </div>

                {/* Barre de filtres */}
                <div className="phaos-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                    <div className="lg:col-span-2">
                        <label className="phaos-label">Recherche multicritère</label>
                        <input
                            type="text"
                            value={recherche}
                            onChange={(e) => setRecherche(e.target.value)}
                            placeholder="Type d'absence, motif, passation, commentaire..."
                            className="phaos-input text-xs"
                        />
                    </div>

                    <div>
                        <label className="phaos-label">Intérim</label>
                        <select
                            value={filtreInterim}
                            onChange={(e) => setFiltreInterim(e.target.value)}
                            className="phaos-input text-xs"
                        >
                            <option value="">Tous les intérimaires</option>
                            {optionsInterim.map((nom) => (
                                <option key={nom} value={nom}>
                                    {nom}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="phaos-label">Date min</label>
                        <input
                            type="date"
                            value={dateMin}
                            onChange={(e) => setDateMin(e.target.value)}
                            className="phaos-input text-xs"
                        />
                    </div>

                    <div>
                        <label className="phaos-label">Date max</label>
                        <input
                            type="date"
                            value={dateMax}
                            onChange={(e) => setDateMax(e.target.value)}
                            className="phaos-input text-xs"
                        />
                    </div>

                    {aFiltresActifs && (
                        <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                            <button
                                type="button"
                                onClick={reinitialiserFiltres}
                                className="text-xs font-semibold text-slate-600 hover:text-phaos-orange px-3 py-1.5"
                            >
                                Réinitialiser les filtres
                            </button>
                        </div>
                    )}
                </div>

                <div className="phaos-card p-0 overflow-hidden">
                    {demandesFiltrees.length === 0 ? (
                        <div className="text-center py-12 text-xs text-slate-500">
                            {demandes.length === 0
                                ? 'Aucune ancienne demande validée ou refusée pour le moment.'
                                : 'Aucune demande ne correspond aux filtres sélectionnés.'}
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
                                    {demandesFiltrees.map((d) => (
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