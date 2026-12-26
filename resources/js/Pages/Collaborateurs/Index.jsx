import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    UserCheck,
    UserX
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function Index({
    collaborateurs = [],
    departements = [],
    postes = [],
    filters = {},
    actifs = 0,
    inactifs = 0
}) {
    const [values, setValues] = useState({
        search: filters.search || '',
        departement_id: filters.departement_id || '',
        poste_id: filters.poste_id || '',
        statut: filters.statut || '',
    });

    const appliquerFiltres = (nextValues) => {
        const payload = Object.fromEntries(
            Object.entries(nextValues).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get(route('collaborateurs.index'), payload, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearch = (e) => {
        e.preventDefault();
        appliquerFiltres(values);
    };

    const reinitialiserFiltres = () => {
        const reset = {
            search: '',
            departement_id: '',
            poste_id: '',
            statut: '',
        };
        setValues(reset);
        router.get(route('collaborateurs.index'), {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const aFiltresActifs = Boolean(
        values.search || values.departement_id || values.poste_id || values.statut
    );

    return (
        <AuthenticatedLayout>
            <Head title="Portail RH - Liste des collaborateurs" />

            <div className="max-w-6xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-4 gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Portail RH — Collaborateurs
                        </h1>
                        <p className="text-xs text-slate-500">
                            {collaborateurs.length} collaborateur(s) enregistré(s)
                        </p>
                    </div>

                    {/* Barre de recherche multicritère */}
                    <form onSubmit={handleSearch} className="flex items-center gap-2">
                        <input
                            type="text"
                            value={values.search}
                            onChange={(e) => {
                                const next = { ...values, search: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            placeholder="Nom, prénom, matricule ou email..."
                            className="phaos-input text-xs py-2 w-64"
                        />
                        <button type="submit" className="phaos-btn-primary text-xs py-2 px-4">
                            Rechercher
                        </button>
                    </form>
                </div>

                {/* Cartes de suivi */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="phaos-card flex items-center justify-between">
                        <div>
                            <span className="block text-xs text-slate-500">
                                Personnels actifs
                            </span>
                            <span className="text-2xl font-bold text-emerald-700">
                                {actifs}
                            </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                            <UserCheck size={20} />
                        </div>
                    </div>

                    <div className="phaos-card flex items-center justify-between">
                        <div>
                            <span className="block text-xs text-slate-500">
                                Personnels inactifs
                            </span>
                            <span className="text-2xl font-bold text-slate-700">
                                {inactifs}
                            </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 text-slate-600">
                            <UserX size={20} />
                        </div>
                    </div>
                </div>

                {/* Filtres Département, Poste & Statut */}
                <div className="phaos-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div>
                        <label className="phaos-label">Département</label>
                        <select
                            value={values.departement_id}
                            onChange={(e) => {
                                const next = { ...values, departement_id: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            className="phaos-input text-xs"
                        >
                            <option value="">Tous les départements</option>
                            {departements.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.libelle}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="phaos-label">Poste</label>
                        <select
                            value={values.poste_id}
                            onChange={(e) => {
                                const next = { ...values, poste_id: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            className="phaos-input text-xs"
                        >
                            <option value="">Tous les postes</option>
                            {postes.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.libelle}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="phaos-label">Statut</label>
                        <select
                            value={values.statut}
                            onChange={(e) => {
                                const next = { ...values, statut: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            className="phaos-input text-xs"
                        >
                            <option value="">Tous les statuts</option>
                            <option value="actif">Actif</option>
                            <option value="inactif">Inactif</option>
                        </select>
                    </div>

                    <div className="flex justify-end">
                        {aFiltresActifs && (
                            <button
                                type="button"
                                onClick={reinitialiserFiltres}
                                className="text-xs font-semibold text-slate-600 hover:text-phaos-orange px-3 py-1.5"
                            >
                                Réinitialiser les filtres
                            </button>
                        )}
                    </div>
                </div>

                {/* Tableau des collaborateurs */}
                <div className="phaos-card overflow-x-auto p-0">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                                <th className="py-3 px-4">Matricule</th>
                                <th className="py-3 px-4">Collaborateur</th>
                                <th className="py-3 px-4">Poste & Département</th>
                                <th className="py-3 px-4">Complétude dossier</th>
                                <th className="py-3 px-4">Statut</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                            {collaborateurs.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-8 text-center text-xs text-slate-500">
                                        Aucun collaborateur trouvé.
                                    </td>
                                </tr>
                            ) : (
                                collaborateurs.map((collab) => (
                                    <tr key={collab.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-3.5 px-4 text-xs font-mono font-semibold text-slate-700">
                                            {collab.matricule || '—'}
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-slate-800">
                                                {collab.nom} {collab.prenom}
                                            </div>
                                            {collab.email && (
                                                <div className="text-xs text-slate-400">{collab.email}</div>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <div className="text-xs font-medium text-slate-700">
                                                {collab.poste}
                                            </div>
                                            <div className="text-[11px] text-slate-400">
                                                {collab.departement}
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                                        collab.completude.estComplet
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                    }`}
                                                >
                                                    {collab.completude.totalFourni}/
                                                    {collab.completude.totalRequis}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <div className="text-xs font-medium text-slate-700">
                                                {collab.statut}
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                                            <Link
                                                href={route('rh.collaborateurs.detail', collab.id)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                                            >
                                                <span>Détail</span>
                                            </Link>

                                            <Link
                                                href={route('collaborateurs.dossier.show', collab.id)}
                                                className="inline-flex items-center px-3 py-1.5 bg-[#004B87]/10 text-orange-600 hover:bg-[#004B87] hover:text-white rounded text-xs font-bold transition-colors"
                                            >
                                                Ouvrir le dossier
                                            </Link>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
