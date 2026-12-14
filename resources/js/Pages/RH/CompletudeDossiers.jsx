import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Building2, CheckCircle2, FolderOpen, Search, User } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function CompletudeDossiers({ dossiers = [] }) {
    const [recherche, setRecherche] = useState('');
    const [filtre, setFiltre] = useState('tous'); // 'tous' | 'incomplets' | 'complets'
    const [filtreOrigine, setFiltreOrigine] = useState('toutes'); // 'toutes' | 'collaborateur' | 'entreprise'

    const dossiersFiltres = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return dossiers.filter((d) => {
            if (filtre === 'incomplets' && d.est_complet) return false;
            if (filtre === 'complets' && !d.est_complet) return false;

            if (filtreOrigine === 'collaborateur' && (d.manquants_collaborateur?.length ?? 0) === 0) {
                return false;
            }
            if (filtreOrigine === 'entreprise' && (d.manquants_entreprise?.length ?? 0) === 0) {
                return false;
            }

            if (!terme) return true;
            return (
                d.nom_complet.toLowerCase().includes(terme) ||
                d.poste.toLowerCase().includes(terme) ||
                d.service.toLowerCase().includes(terme)
            );
        });
    }, [dossiers, recherche, filtre, filtreOrigine]);

    return (
        <AuthenticatedLayout>
            <Head title="Complétude Documentaire des Dossiers RH" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                <div className="border-b border-slate-200 pb-4">
                    <Link
                        href={route('dashboard.rh')}
                        className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
                    >
                        <ArrowLeft size={13} />
                        <span>Retour au tableau de bord RH</span>
                    </Link>
                    <h1 className="text-xl font-bold text-phaos-navy">
                        État de Complétude Documentaire des Dossiers
                    </h1>
                    <p className="text-xs text-slate-500">
                        Suivi des pièces obligatoires à fournir par le collaborateur et par l'entreprise.
                    </p>
                </div>

                {/* Barre de recherche et filtres */}
                <div className="phaos-card py-3 px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                        <Search
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Rechercher un collaborateur, poste, service..."
                            className="phaos-input text-xs pl-8"
                            value={recherche}
                            onChange={(e) => setRecherche(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* Filtre statut */}
                        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                            {[
                                { id: 'tous', label: 'Tous' },
                                { id: 'incomplets', label: 'Incomplets' },
                                { id: 'complets', label: 'Complets' },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setFiltre(tab.id)}
                                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                                        filtre === tab.id
                                            ? 'bg-white text-phaos-navy shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Filtre origine des documents manquants */}
                        <select
                            className="phaos-input text-xs w-auto py-1.5"
                            value={filtreOrigine}
                            onChange={(e) => setFiltreOrigine(e.target.value)}
                        >
                            <option value="toutes">Toutes origines manquantes</option>
                            <option value="collaborateur">Manquants côté Collaborateur</option>
                            <option value="entreprise">Manquants côté Entreprise</option>
                        </select>
                    </div>
                </div>

                {/* Tableau */}
                <div className="phaos-card p-0 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4 font-bold">Collaborateur</th>
                                    <th className="py-3 px-4 font-bold">Poste & Service</th>
                                    <th className="py-3 px-4 font-bold w-48">Complétude pièces</th>
                                    <th className="py-3 px-4 font-bold">Documents manquants (Collaborateur / Entreprise)</th>
                                    <th className="py-3 px-4 font-bold text-right">Dossier</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {dossiersFiltres.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center text-slate-500">
                                            Aucun dossier ne correspond aux critères sélectionnés.
                                        </td>
                                    </tr>
                                ) : (
                                    dossiersFiltres.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70">
                                            <td className="py-3.5 px-4 font-bold text-phaos-navy">
                                                {d.nom_complet}
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-600">
                                                {d.poste} — {d.service}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${
                                                                    d.est_complet
                                                                        ? 'bg-emerald-600'
                                                                        : 'bg-orange-600'
                                                                }`}
                                                                style={{ width: `${d.pourcentage}%` }}
                                                            />
                                                        </div>
                                                        <span className="font-bold text-slate-800 w-10 text-right">
                                                            {d.pourcentage}%
                                                        </span>
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">
                                                        {d.completes}/{d.total} pièce(s) déposée(s)
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                {d.est_complet ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                                        <CheckCircle2 size={14} />
                                                        Dossier complet
                                                    </span>
                                                ) : (
                                                    <div className="space-y-1.5">
                                                        {(d.manquants_collaborateur?.length ?? 0) > 0 && (
                                                            <div className="flex flex-wrap items-center gap-1">
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 mr-1">
                                                                    <User size={11} />
                                                                    Collaborateur :
                                                                </span>
                                                                {d.manquants_collaborateur.map((m, idx) => (
                                                                    <span
                                                                        key={`col-${idx}`}
                                                                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 text-orange-800 border border-orange-200"
                                                                    >
                                                                        {m}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {(d.manquants_entreprise?.length ?? 0) > 0 && (
                                                            <div className="flex flex-wrap items-center gap-1">
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 mr-1">
                                                                    <Building2 size={11} />
                                                                    Entreprise :
                                                                </span>
                                                                {d.manquants_entreprise.map((m, idx) => (
                                                                    <span
                                                                        key={`ent-${idx}`}
                                                                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                                                                    >
                                                                        {m}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-right">
                                                <Link
                                                    href={route('collaborateurs.dossier.show', d.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:border-orange-500 hover:text-orange-600 text-slate-700 font-bold text-[11px] transition-colors"
                                                >
                                                    <FolderOpen size={12} />
                                                    <span>Ouvrir</span>
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}