import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Circle,
    Search,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function SuiviOnboarding({ collaborateurs = [] }) {
    const [recherche, setRecherche] = useState('');
    const [filtreStatut, setFiltreStatut] = useState('tous'); // 'tous' | 'EN_COURS' | 'TERMINE'

    const collaborateursFiltres = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        return collaborateurs.filter((c) => {
            if (filtreStatut === 'TERMINE' && c.statut !== 'TERMINE') return false;
            if (filtreStatut === 'EN_COURS' && c.statut === 'TERMINE') return false;

            if (!terme) return true;

            return (
                c.nom_complet.toLowerCase().includes(terme) ||
                (c.matricule && c.matricule.toLowerCase().includes(terme)) ||
                c.poste.toLowerCase().includes(terme)
            );
        });
    }, [collaborateurs, recherche, filtreStatut]);

    return (
        <AuthenticatedLayout>
            <Head title="Suivi Onboarding Équipe - PHAOS PEOPLE" />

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
                            Suivi Détaillé de l'Onboarding de mon Équipe
                        </h1>
                        <p className="text-xs text-slate-500">
                            Avancement étape par étape de l'intégration de vos collaborateurs rattachés.
                        </p>
                    </div>
                </div>

                {/* Filtres */}
                <div className="phaos-card py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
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
                            { id: 'EN_COURS', label: 'En cours' },
                            { id: 'TERMINE', label: 'Terminés' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFiltreStatut(tab.id)}
                                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                                    filtreStatut === tab.id
                                        ? 'bg-white text-phaos-navy shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Liste détaillée */}
                {collaborateursFiltres.length === 0 ? (
                    <div className="phaos-card py-12 text-center text-xs text-slate-500">
                        Aucun collaborateur trouvé pour ce filtre.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {collaborateursFiltres.map((c) => (
                            <div key={c.id} className="phaos-card space-y-4">
                                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                                    <div>
                                        <div className="text-sm font-bold text-phaos-navy">
                                            {c.nom_complet}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                            {c.poste} — {c.service}
                                            {c.date_embauche ? ` • Entrée : ${c.date_embauche}` : ''}
                                        </div>
                                    </div>

                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                                            c.statut === 'TERMINE'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-indigo-100 text-indigo-700'
                                        }`}
                                    >
                                        {c.pourcentage}% ({c.etapes_faites}/{c.etapes_total})
                                    </span>
                                </div>

                                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full ${
                                            c.statut === 'TERMINE' ? 'bg-emerald-600' : 'bg-indigo-600'
                                        }`}
                                        style={{ width: `${c.pourcentage}%` }}
                                    />
                                </div>

                                <ul className="space-y-1.5 text-xs">
                                    {(c.etapes || []).map((etape, idx) => (
                                        <li
                                            key={idx}
                                            className={`flex items-center gap-2 ${
                                                etape.fait ? 'text-slate-700' : 'text-slate-400'
                                            }`}
                                        >
                                            {etape.fait ? (
                                                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                                            ) : (
                                                <Circle size={14} className="text-slate-300 shrink-0" />
                                            )}
                                            <span className={etape.fait ? 'font-medium' : ''}>
                                                {etape.label}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
