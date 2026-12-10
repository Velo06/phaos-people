import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function CompletudeDossiers({ dossiers = [] }) {
    const [recherche, setRecherche] = useState('');
    const [filtre, setFiltre] = useState('tous'); // 'tous' | 'incomplets' | 'complets'

    const dossiersFiltres = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return dossiers.filter((d) => {
            if (filtre === 'incomplets' && d.est_complet) return false;
            if (filtre === 'complets' && !d.est_complet) return false;

            if (!terme) return true;
            return (
                d.nom_complet.toLowerCase().includes(terme) ||
                d.poste.toLowerCase().includes(terme) ||
                d.service.toLowerCase().includes(terme)
            );
        });
    }, [dossiers, recherche, filtre]);

    return (
        <AuthenticatedLayout>
            <Head title="Complétude des Dossiers RH" />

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
                        État de Complétude des Dossiers Collaborateurs
                    </h1>
                    <p className="text-xs text-slate-500">
                        Contrôle des informations administratives et pièces obligatoires par collaborateur.
                    </p>
                </div>

                <div className="phaos-card py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Rechercher un collaborateur..."
                            className="phaos-input text-xs pl-8"
                            value={recherche}
                            onChange={(e) => setRecherche(e.target.value)}
                        />
                    </div>

                    <div className="flex gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 w-fit">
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
                </div>

                <div className="phaos-card p-0 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4 font-bold">Collaborateur</th>
                                    <th className="py-3 px-4 font-bold">Poste & Service</th>
                                    <th className="py-3 px-4 font-bold w-48">Complétude</th>
                                    <th className="py-3 px-4 font-bold">Éléments manquants</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {dossiersFiltres.map((d) => (
                                    <tr key={d.id} className="hover:bg-slate-50/70">
                                        <td className="py-3.5 px-4 font-bold text-phaos-navy">{d.nom_complet}</td>
                                        <td className="py-3.5 px-4 text-slate-600">
                                            {d.poste} — {d.service}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${
                                                            d.est_complet ? 'bg-emerald-600' : 'bg-[#004B87]'
                                                        }`}
                                                        style={{ width: `${d.pourcentage}%` }}
                                                    />
                                                </div>
                                                <span className="font-bold text-slate-800 w-10 text-right">
                                                    {d.pourcentage}%
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            {d.est_complet ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                                    <CheckCircle2 size={14} />
                                                    Dossier complet
                                                </span>
                                            ) : (
                                                <div className="flex flex-wrap gap-1">
                                                    {d.manquants.map((m, idx) => (
                                                        <span
                                                            key={idx}
                                                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                                                        >
                                                            {m}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
