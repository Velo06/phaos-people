import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Calendar, CheckCircle2, UserCheck, ArrowLeft } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function MesInterims({ demandes = [], collaborateurs = [] }) {
    const [recherche, setRecherche] = useState('');
    const [filtreCollaborateur, setFiltreCollaborateur] = useState('');
    const [dateMin, setDateMin] = useState('');
    const [dateMax, setDateMax] = useState('');

    const optionsCollaborateurs = useMemo(() => {
        if (collaborateurs.length > 0) return collaborateurs;
        return [
            ...new Set(
                demandes
                    .map((d) => (d.demandeur ? d.demandeur.trim() : ''))
                    .filter(Boolean)
            ),
        ].sort();
    }, [demandes, collaborateurs]);

    const demandesFiltrees = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return demandes.filter((d) => {
            if (filtreCollaborateur && (d.demandeur || '').trim() !== filtreCollaborateur) {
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
                d.demandeur,
                d.type_absence,
                d.type_permission,
                d.passation,
                d.statut_libelle,
                d.date_debut,
                d.date_fin,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return champsRecherche.includes(terme);
        });
    }, [demandes, recherche, filtreCollaborateur, dateMin, dateMax]);

    const aFiltresActifs = Boolean(
        recherche.trim() || filtreCollaborateur || dateMin || dateMax
    );

    const reinitialiserFiltres = () => {
        setRecherche('');
        setFiltreCollaborateur('');
        setDateMin('');
        setDateMax('');
    };

    return (
        <AuthenticatedLayout>
            <Head title="Mes Intérims Validés - PHAOS PEOPLE" />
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
                            Absences Validées dont je suis Intérimaire
                        </h1>
                        <p className="text-xs text-slate-500">
                            Retrouvez les périodes confirmées durant lesquelles vous assurez la continuité des dossiers de vos collègues.
                        </p>
                    </div>
                    <div className="text-xs font-semibold text-slate-500">
                        {demandesFiltrees.length} / {demandes.length} passation(s) affichée(s)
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
                            placeholder="Collaborateur, type d'absence, consignes de passation..."
                            className="phaos-input text-xs"
                        />
                    </div>

                    <div>
                        <label className="phaos-label">Collaborateur remplacé</label>
                        <select
                            value={filtreCollaborateur}
                            onChange={(e) => setFiltreCollaborateur(e.target.value)}
                            className="phaos-input text-xs"
                        >
                            <option value="">Tous les collaborateurs</option>
                            {optionsCollaborateurs.map((nom) => (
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
                                ? 'Aucune absence validée ne vous désigne comme intérimaire pour le moment.'
                                : 'Aucune passation ne correspond aux filtres sélectionnés.'}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Collaborateur remplacé</th>
                                        <th className="py-3 px-4 font-bold">Type d'absence</th>
                                        <th className="py-3 px-4 font-bold">Période d'intérim</th>
                                        <th className="py-3 px-4 font-bold">Consignes de passation</th>
                                        <th className="py-3 px-4 font-bold">Statut</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {demandesFiltrees.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70 align-top">
                                            {/* Collaborateur remplacé */}
                                            <td className="py-3.5 px-4">
                                                <div className="inline-flex items-center gap-1.5 font-bold text-phaos-navy">
                                                    <UserCheck size={14} className="text-orange-600" />
                                                    <span>{d.demandeur}</span>
                                                </div>
                                            </td>

                                            {/* Type d'absence */}
                                            <td className="py-3.5 px-4 font-semibold text-slate-800">
                                                {d.type_absence}
                                                {d.type_permission ? ` — ${d.type_permission}` : ''}
                                            </td>

                                            {/* Période */}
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

                                            {/* Consignes de passation */}
                                            <td className="py-3.5 px-4 max-w-md text-slate-700">
                                                {d.passation || (
                                                    <span className="text-slate-400 italic">
                                                        Aucune consigne de passation renseignée
                                                    </span>
                                                )}
                                            </td>

                                            {/* Statut */}
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                                    <CheckCircle2 size={12} />
                                                    {d.statut_libelle}
                                                </span>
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