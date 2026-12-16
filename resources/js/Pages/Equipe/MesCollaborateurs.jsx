import React, { useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    CalendarOff,
    CheckCircle2,
    Clock,
    Mail,
    Phone,
    Users,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function MesCollaborateurs({
    collaborateurs = [],
    departements = [],
    postes = [],
}) {
    const [recherche, setRecherche] = useState('');
    const [filtrePresence, setFiltrePresence] = useState('tous'); // 'tous' | 'presents' | 'absents'
    const [filtreDepartement, setFiltreDepartement] = useState('');
    const [filtrePoste, setFiltrePoste] = useState('');
    const { peutValiderAbsences } = usePage().props;

    const optionsDepartements = useMemo(() => {
        if (departements.length > 0) return departements;
        return [...new Set(collaborateurs.map((c) => c.service).filter((v) => v && v !== '—'))].sort();
    }, [collaborateurs, departements]);

    const optionsPostes = useMemo(() => {
        if (postes.length > 0) return postes;
        return [...new Set(collaborateurs.map((c) => c.poste).filter((v) => v && v !== '—'))].sort();
    }, [collaborateurs, postes]);

    const stats = useMemo(() => {
        const total = collaborateurs.length;
        const absents = collaborateurs.filter((c) => c.est_absent_aujourdhui).length;
        return {
            total,
            absents,
            presents: total - absents,
        };
    }, [collaborateurs]);

    const collaborateursFiltres = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return collaborateurs.filter((c) => {
            if (filtrePresence === 'presents' && c.est_absent_aujourdhui) return false;
            if (filtrePresence === 'absents' && !c.est_absent_aujourdhui) return false;
            if (filtreDepartement && c.service !== filtreDepartement) return false;
            if (filtrePoste && c.poste !== filtrePoste) return false;

            if (!terme) return true;

            return (
                c.nom_complet.toLowerCase().includes(terme) ||
                (c.matricule && c.matricule.toLowerCase().includes(terme)) ||
                c.poste.toLowerCase().includes(terme) ||
                c.service.toLowerCase().includes(terme) ||
                (c.email && c.email.toLowerCase().includes(terme))
            );
        });
    }, [collaborateurs, recherche, filtrePresence, filtreDepartement, filtrePoste]);

    const aFiltresActifs = Boolean(
        recherche.trim() || filtrePresence !== 'tous' || filtreDepartement || filtrePoste
    );

    const reinitialiserFiltres = () => {
        setRecherche('');
        setFiltrePresence('tous');
        setFiltreDepartement('');
        setFiltrePoste('');
    };

    return (
        <AuthenticatedLayout>
            <Head title="Mes Collaborateurs - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Mes Collaborateurs
                        </h1>
                        <p className="text-xs text-slate-500">
                            Liste des membres de votre équipe dont vous êtes le supérieur hiérarchique direct.
                        </p>
                    </div>

                    {peutValiderAbsences && (
                        <Link
                            href={route('absences.validations.index')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold w-fit"
                        >
                            <Clock size={14} />
                            <span>Accéder aux validations</span>
                        </Link>
                    )}
                </div>

                {/* Cartes récapitulatives */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="phaos-card py-3.5 px-4 flex items-center justify-between">
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">
                                Effectif rattaché
                            </div>
                            <div className="text-xl font-bold text-phaos-navy mt-0.5">
                                {stats.total}
                            </div>
                        </div>
                        <Users size={22} className="text-orange-600" />
                    </div>

                    <div className="phaos-card py-3.5 px-4 flex items-center justify-between">
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">
                                En poste aujourd'hui
                            </div>
                            <div className="text-xl font-bold text-emerald-700 mt-0.5">
                                {stats.presents}
                            </div>
                        </div>
                        <CheckCircle2 size={22} className="text-emerald-600" />
                    </div>

                    <div className="phaos-card py-3.5 px-4 flex items-center justify-between">
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">
                                Absents aujourd'hui
                            </div>
                            <div className="text-xl font-bold text-amber-700 mt-0.5">
                                {stats.absents}
                            </div>
                        </div>
                        <CalendarOff size={22} className="text-amber-600" />
                    </div>
                </div>

                {/* Barre de recherche et filtres */}
                <div className="phaos-card py-3.5 px-4 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex-1 max-w-md">
                            <input
                                type="text"
                                placeholder="Rechercher par nom, matricule, email, poste ou service..."
                                className="phaos-input text-xs"
                                value={recherche}
                                onChange={(e) => setRecherche(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 w-fit">
                            {[
                                { id: 'tous', label: 'Tous' },
                                { id: 'presents', label: 'Présents' },
                                { id: 'absents', label: 'Absents' },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setFiltrePresence(tab.id)}
                                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                                        filtrePresence === tab.id
                                            ? 'bg-white text-phaos-navy shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end pt-1">
                        <div>
                            <label className="phaos-label">Département</label>
                            <select
                                value={filtreDepartement}
                                onChange={(e) => setFiltreDepartement(e.target.value)}
                                className="phaos-input text-xs"
                            >
                                <option value="">Tous les départements</option>
                                {optionsDepartements.map((dept) => (
                                    <option key={dept} value={dept}>
                                        {dept}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="phaos-label">Poste</label>
                            <select
                                value={filtrePoste}
                                onChange={(e) => setFiltrePoste(e.target.value)}
                                className="phaos-input text-xs"
                            >
                                <option value="">Tous les postes</option>
                                {optionsPostes.map((poste) => (
                                    <option key={poste} value={poste}>
                                        {poste}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-3">
                            <span className="text-[11px] text-slate-500">
                                {collaborateursFiltres.length} résultat(s)
                            </span>
                            {aFiltresActifs && (
                                <button
                                    type="button"
                                    onClick={reinitialiserFiltres}
                                    className="text-xs font-semibold text-slate-600 hover:text-phaos-orange px-2.5 py-1"
                                >
                                    Réinitialiser les filtres
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Tableau des collaborateurs */}
                <div className="phaos-card p-0 overflow-hidden">
                    {collaborateursFiltres.length === 0 ? (
                        <div className="text-center py-12 text-xs text-slate-500">
                            {collaborateurs.length === 0
                                ? 'Aucun collaborateur n’est actuellement rattaché sous votre responsabilité hiérarchique.'
                                : 'Aucun collaborateur ne correspond à votre recherche.'}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Collaborateur</th>
                                        <th className="py-3 px-4 font-bold">Poste & Service</th>
                                        <th className="py-3 px-4 font-bold">Contact</th>
                                        <th className="py-3 px-4 font-bold">Situation du jour</th>
                                        <th className="py-3 px-4 font-bold">Solde congés</th>
                                        <th className="py-3 px-4 font-bold text-right">Demandes en cours</th>
                                        <th className="py-3 px-4 font-bold">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {collaborateursFiltres.map((c) => (
                                        <tr key={c.id} className="hover:bg-slate-50/70 align-middle">
                                            {/* Collaborateur */}
                                            <td className="py-3.5 px-4">
                                                <div className="font-bold text-phaos-navy">
                                                    {c.nom_complet}
                                                </div>
                                                {c.matricule && (
                                                    <div className="text-[11px] text-slate-400">
                                                        Matricule : {c.matricule}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Poste & Service */}
                                            <td className="py-3.5 px-4">
                                                <div className="font-semibold text-slate-800">
                                                    {c.poste}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {c.service}
                                                </div>
                                            </td>

                                            {/* Contact */}
                                            <td className="py-3.5 px-4 space-y-1 text-[11px] text-slate-600">
                                                {c.email && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Mail size={12} className="text-slate-400" />
                                                        <span>{c.email}</span>
                                                    </div>
                                                )}
                                                {c.telephone && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Phone size={12} className="text-slate-400" />
                                                        <span>{c.telephone}</span>
                                                    </div>
                                                )}
                                                {!c.email && !c.telephone && <span>—</span>}
                                            </td>

                                            {/* Situation du jour */}
                                            <td className="py-3.5 px-4">
                                                {c.est_absent_aujourdhui ? (
                                                    <div className="space-y-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                            Absent ({c.absence_actuelle?.type})
                                                        </span>
                                                        <div className="text-[11px] text-slate-500">
                                                            Jusqu'au {c.absence_actuelle?.date_fin}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                                        En poste
                                                    </span>
                                                )}
                                            </td>

                                            {/* Solde congés */}
                                            <td className="py-3.5 px-4 whitespace-nowrap font-bold text-slate-700">
                                                {c.solde_restant !== null
                                                    ? `${c.solde_restant} jour(s)`
                                                    : '—'}
                                            </td>

                                            {/* Demandes en attente */}
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                {c.nb_demandes_en_attente > 0 ? (
                                                    <Link
                                                        href={route('absences.validations.index')}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFEDD5] text-orange-600 hover:border-[#FED7AA]"
                                                    >
                                                        <span>{c.nb_demandes_en_attente} à traiter</span>
                                                    </Link>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">
                                                        Aucune
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                <Link
                                                    href={route('rh.collaborateurs.detail', c.id)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                                                >
                                                    <span>Détail</span>
                                                </Link>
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