import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    CheckSquare,
    Clock,
    Rocket,
    Users,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function ChefHierarchique({
    chef = {},
    validationsSummary = {},
    onboardingEquipeSummary = {},
    absenteismeEquipeSummary = {},
}) {
    const { peutValiderAbsences } = usePage().props;
    const {
        a_valider_count = 0,
        dernieres_demandes = [],
    } = validationsSummary;

    const {
        taux_moyen = 0,
        termines_count = 0,
        en_cours_count = 0,
        total_equipe = 0,
    } = onboardingEquipeSummary;

    const {
        mois_libelle = '',
        taux_absenteisme = 0,
        jours_absence_total = 0,
        jours_ouvrables_equipe = 0,
        collaborateurs_absents_count = 0,
    } = absenteismeEquipeSummary;

    return (
        <AuthenticatedLayout>
            <Head title="Tableau de bord Chef Hiérarchique - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Espace Manager — {chef.nom_complet}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {chef.poste}
                            {chef.service ? ` — ${chef.service}` : ''} • {chef.effectif_equipe ?? 0} collaborateur(s) rattaché(s)
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route('equipe.mes-collaborateurs')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                        >
                            <Users size={14} />
                            <span>Mon équipe</span>
                        </Link>

                        {peutValiderAbsences && (
                            <Link
                                href={route('absences.validations.index')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold"
                            >
                                <CheckSquare size={14} />
                                <span>Traiter les validations ({a_valider_count})</span>
                            </Link>
                        )}
                    </div>
                </div>

                {/* 3 Cartes KPI principales cliquables */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {/* Carte 1 : Demandes d'absence à valider */}
                    {peutValiderAbsences && (
                    <Link
                        href={route('absences.validations.index')}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                                    <Clock size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Demandes à valider
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        En attente de votre décision N+1
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="flex items-baseline justify-between pt-2 border-t border-slate-100">
                            <span className="text-3xl font-extrabold text-phaos-navy">
                                {a_valider_count}
                            </span>
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    a_valider_count > 0
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-emerald-100 text-emerald-700'
                                }`}
                            >
                                {a_valider_count > 0 ? 'Action requise' : 'À jour'}
                            </span>
                        </div>

                        <div className="text-[11px] font-semibold text-orange-600">
                            Ouvrir la file de validation →
                        </div>
                    </Link>
                    )}

                    {/* Carte 2 : Suivi Onboarding de son équipe */}
                    <Link
                        href={route('equipe.onboarding')}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]">
                                    <Rocket size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Suivi Onboarding Équipe
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {termines_count}/{total_equipe} intégration(s) finalisée(s)
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-600">Progression moyenne</span>
                                <span className="text-[#D97706]">{taux_moyen}%</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                    className="h-full rounded-full bg-indigo-600 transition-all"
                                    style={{ width: `${taux_moyen}%` }}
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">
                                {en_cours_count} parcours en cours
                            </span>
                            <span className="font-semibold text-orange-600">
                                Voir le détail →
                            </span>
                        </div>
                    </Link>

                    {/* Carte 3 : Suivi Taux d'Absentéisme de son équipe */}
                    <Link
                        href={route('equipe.absenteisme')}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-[#FFF7ED] text-orange-600 border border-[#FED7AA]">
                                    <Activity size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Taux d'Absentéisme Équipe
                                    </h2>
                                    <p className="text-[11px] text-slate-500 capitalize">
                                        Période : {mois_libelle}
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="flex items-baseline justify-between pt-2 border-t border-slate-100">
                            <span className="text-3xl font-extrabold text-phaos-navy">
                                {taux_absenteisme}%
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                                {jours_absence_total}j / {jours_ouvrables_equipe}j ouvrés
                            </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">
                                {collaborateurs_absents_count} collaborateur(s) absent(s) ce mois
                            </span>
                            <span className="font-semibold text-orange-600">
                                Voir l'analyse →
                            </span>
                        </div>
                    </Link>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
