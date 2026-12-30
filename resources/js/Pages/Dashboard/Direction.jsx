import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    CheckSquare,
    Clock,
    FileSignature,
    Rocket,
    UserCheck,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function Direction({
    direction = {},
    validationsSummary = {},
    onboardingSummary = {},
    absenteismeSummary = {},
    comptesSummary = {},
    signatureDocumentsSummary = {},
}) {
    const { peutValiderAbsences } = usePage().props;

    const {
        a_valider_count = 0,
    } = validationsSummary;

    const {
        taux_moyen: onboardingPct = 0,
        termines_count: onboardingTermines = 0,
        en_cours_count: onboardingEnCours = 0,
        total_effectif: onboardingTotal = 0,
    } = onboardingSummary;

    const {
        mois_libelle = '',
        taux_absenteisme = 0,
        jours_absence_total = 0,
        jours_ouvrables_total = 0,
        collaborateurs_absents_count = 0,
    } = absenteismeSummary;

    const {
        en_attente_count: comptesEnAttenteCount = 0,
        valides_count: comptesValidesCount = 0,
        total_count: comptesTotalCount = 0,
    } = comptesSummary;

    const {
        a_signer_count: aSignerDirectionCount = 0,
    } = signatureDocumentsSummary;

    const hrefSignatureDocuments = (() => {
        if (typeof route === 'function') {
            for (const name of 'direction.documents.index') {
                try {
                    return route(name);
                } catch (_) {
                    // Essayer le nom suivant
                }
            }
        }
        return '/direction/documents-a-signer';
    })();

    return (
        <AuthenticatedLayout>
            <Head title="Tableau de bord Direction - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Pilotage Direction — {direction.nom_complet}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {direction.poste} • Effectif global : {direction.effectif_total ?? 0} collaborateur(s)
                        </p>
                    </div>

                    {/* {peutValiderAbsences && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={route('absences.validations.index')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold"
                            >
                                <CheckSquare size={14} />
                                <span>Validations absences ({a_valider_count})</span>
                            </Link>
                        </div>
                    )} */}
                </div>

                {/* Cartes KPI principales cliquables */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {/* 1. Demandes d'absence à valider */}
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
                                            Demandes d'absence à valider
                                        </h2>
                                        <p className="text-[11px] text-slate-500">
                                            Visa Direction & périmètre hiérarchique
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
                                    {a_valider_count > 0 ? 'À traiter' : 'À jour'}
                                </span>
                            </div>

                            <div className="text-[11px] font-semibold text-orange-600">
                                Ouvrir la file de validation →
                            </div>
                        </Link>
                    )}

                    {/* 2. Documents d'entreprise à signer */}
                    <Link
                        href={hrefSignatureDocuments}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-orange-50 text-orange-600 border border-orange-200">
                                    <FileSignature size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Documents à signer
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        Transmis par les RH • Signature électronique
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
                                {aSignerDirectionCount}
                            </span>
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    aSignerDirectionCount > 0
                                        ? 'bg-orange-100 text-orange-800'
                                        : 'bg-emerald-100 text-emerald-700'
                                }`}
                            >
                                {aSignerDirectionCount > 0 ? 'À signer' : 'À jour'}
                            </span>
                        </div>

                        <div className="text-[11px] font-semibold text-orange-600">
                            Ouvrir l'interface de signature →
                        </div>
                    </Link>

                    {/* 3. Suivi Onboarding */}
                    <Link
                        href={route('direction.onboarding')}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]">
                                    <Rocket size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Suivi Onboarding
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {onboardingTermines}/{onboardingTotal} intégration(s) terminée(s)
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
                                <span className="text-[#D97706]">{onboardingPct}%</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                    className="h-full rounded-full bg-indigo-600 transition-all"
                                    style={{ width: `${onboardingPct}%` }}
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">{onboardingEnCours} en cours</span>
                            <span className="font-semibold text-orange-600">Voir le détail →</span>
                        </div>
                    </Link>

                    {/* 4. Suivi Taux d'Absentéisme */}
                    <Link
                        href={route('direction.absenteisme')}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-[#FFF7ED] text-orange-600 border border-[#FED7AA]">
                                    <Activity size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Suivi Taux d'Absentéisme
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
                            {/* <span className="text-[11px] font-semibold text-slate-500">
                                {jours_absence_total}j / {jours_ouvrables_total}j ouvrés
                            </span> */}
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">
                                {collaborateurs_absents_count} collaborateur(s) absent(s)
                            </span>
                            <span className="font-semibold text-orange-600">Voir l'analyse →</span>
                        </div>
                    </Link>

                    {/* 5. Comptes collaborateurs à valider */}
                    <Link
                        href="/direction/comptes-a-valider"
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-[#F3F4F6] text-[#111827] border border-[#D1D5DB]">
                                    <UserCheck size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Comptes collaborateurs à valider
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {comptesValidesCount}/{comptesTotalCount} compte(s) validé(s)
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-center">
                            <div className="p-2 rounded-lg bg-[#F3F4F6]/70">
                                <div className="text-lg font-extrabold text-[#111827]">
                                    {comptesEnAttenteCount}
                                </div>
                                <div className="text-[10px] font-semibold text-[#1F2937]">
                                    En attente
                                </div>
                            </div>
                            <div className="p-2 rounded-lg bg-emerald-50/70">
                                <div className="text-lg font-extrabold text-emerald-700">
                                    {comptesValidesCount}
                                </div>
                                <div className="text-[10px] font-semibold text-emerald-800">
                                    Validés
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                            <span
                                className={`font-semibold ${
                                    comptesEnAttenteCount > 0 ? 'text-[#111827]' : 'text-emerald-700'
                                }`}
                            >
                                {comptesEnAttenteCount > 0
                                    ? `${comptesEnAttenteCount} compte(s) à valider`
                                    : 'Tous les comptes sont validés'}
                            </span>
                            <span className="font-semibold text-orange-600">Consulter →</span>
                        </div>
                    </Link>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
