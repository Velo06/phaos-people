import React from "react";
import { Head, Link } from "@inertiajs/react";
import {
    AlertCircle,
    ArrowRight,
    Calendar,
    CheckCircle2,
    Clock,
    Download,
    FileCheck2,
    FileText,
    FolderOpen,
    Plus,
    Rocket,
    ShieldCheck,
    UserCheck,
    BookOpen,
} from "lucide-react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import "@/../css/collaborateur.css";

export default function Collaborateur({
    collaborateur = {},
    absencesSummary = {},
    dossierSummary = {},
    onboardingSummary = {},
    documentsSummary = {},
}) {
    const {
        solde_disponible = 0,
        en_cours_count = 0,
        validees_count = 0,
        interims_a_venir_count = 0,
        validations_a_traiter_count = 0,
    } = absencesSummary;

    const {
        pourcentage: dossierPct = 0,
        completes: dossierCompletes = 0,
        total: dossierTotal = 0,
        manquants: dossierManquants = [],
        est_complet: dossierComplet = false,
    } = dossierSummary;

    const {
        statut: onboardingStatut = "EN_COURS",
        libelle_statut: onboardingLibelle = "En cours",
        pourcentage: onboardingPct = 0,
        etapes_faites: onboardingFaites = 0,
        etapes_total: onboardingTotal = 0,
        prochaine_etape: prochaineEtapeOnboarding = null,
    } = onboardingSummary;

    const {
        a_lire_approuver_count = 0,
        signes_telechargeables_count = 0,
        total_count: docsTotalCount = 0,
        lus_count: docsLusCount = 0,
        lecture_pct: docsLecturePct = 100,
    } = documentsSummary;

    const hrefDocuments =
        typeof route === "function" && collaborateur?.id
            ? route("collaborateurs.dossier.show", collaborateur.id)
            : "#";

    return (
        <AuthenticatedLayout>
            <Head title="Tableau de bord Collaborateur - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête de bienvenue */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Bonjour,{" "}
                            {collaborateur.nom_complet || "Collaborateur"}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {collaborateur.poste}
                            {collaborateur.service
                                ? ` — ${collaborateur.service}`
                                : ""}
                            {collaborateur.matricule
                                ? ` • Matricule ${collaborateur.matricule}`
                                : ""}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route("absences.calendrier")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                        >
                            <Calendar size={14} />
                            <span>Calendrier absences</span>
                        </Link>

                        <Link
                            href={route("conges.create")}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-phaos-navy hover:bg-[#C2410C] text-white text-xs font-bold"
                        >
                            <Plus size={15} />
                            <span>Nouvelle demande d'absence</span>
                        </Link>
                    </div>
                </div>

                {/* Bandeau d'alerte si le collaborateur a des validations d'équipe à traiter */}
                {validations_a_traiter_count > 0 && (
                    <Link
                        href={route("absences.validations.index")}
                        className="block p-4 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] hover:bg-[#FFEDD5]/70 transition-colors"
                    >
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#004B87] text-white">
                                    <ShieldCheck size={18} />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-phaos-navy">
                                        {validations_a_traiter_count} demande(s)
                                        d'absence en attente de votre validation
                                    </div>
                                    <div className="text-[11px] text-slate-600">
                                        Cliquez ici pour ouvrir l'espace de
                                        validation et traiter les demandes.
                                    </div>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-orange-600 shrink-0"
                            />
                        </div>
                    </Link>
                )}

                {/* Cartes principales cliquables */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {/* Carte 1 : Demande & Validation d'Absence */}
                    <Link
                        href={route("absences.en-cours")}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                                    <Clock size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Demandes d'Absence
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        Suivi de validation & solde
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                            <div className="p-2 rounded-lg bg-slate-50">
                                <div className="text-base font-bold text-phaos-navy">
                                    {solde_disponible}j
                                </div>
                                <div className="text-[10px] font-semibold text-slate-500">
                                    Solde congés
                                </div>
                            </div>
                            <div className="p-2 rounded-lg bg-amber-50/70">
                                <div className="text-base font-bold text-amber-700">
                                    {en_cours_count}
                                </div>
                                <div className="text-[10px] font-semibold text-amber-800">
                                    En cours
                                </div>
                            </div>
                            <div className="p-2 rounded-lg bg-emerald-50/70">
                                <div className="text-base font-bold text-emerald-700">
                                    {validees_count}
                                </div>
                                <div className="text-[10px] font-semibold text-emerald-800">
                                    Validées
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                            <span>Voir mes demandes en cours</span>
                            {interims_a_venir_count > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFEDD5] text-orange-600 font-bold">
                                    <UserCheck size={11} />
                                    {interims_a_venir_count} intérim(s)
                                </span>
                            )}
                        </div>
                    </Link>

                    {/* Carte 2 : Documents d'entreprise (Lire / Approuver / Télécharger) */}
                    <Link
                        href={hrefDocuments}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div
                                    className={`p-2.5 rounded-lg border ${
                                        a_lire_approuver_count > 0
                                            ? "bg-orange-50 text-orange-600 border-orange-200"
                                            : "bg-[#FFF7ED] text-[#004B87] border-[#FED7AA]"
                                    }`}
                                >
                                    <FileText size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Documents Entreprise
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        Lire, approuver & télécharger
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-center">
                            <div className="p-2 rounded-lg bg-orange-50/70">
                                <div className="text-base font-bold text-orange-600">
                                    {a_lire_approuver_count}
                                </div>
                                <div className="text-[10px] font-semibold text-orange-800">
                                    À lire / approuver
                                </div>
                            </div>
                            <div className="p-2 rounded-lg bg-emerald-50/70">
                                <div className="text-base font-bold text-emerald-700">
                                    {signes_telechargeables_count}
                                </div>
                                <div className="text-[10px] font-semibold text-emerald-800">
                                    Signés (télécharger)
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                            {a_lire_approuver_count > 0 ? (
                                <span className="font-semibold text-orange-600">
                                    {a_lire_approuver_count} document(s) en
                                    attente d'action
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <Download size={12} />
                                    {signes_telechargeables_count > 0
                                        ? "Documents signés disponibles"
                                        : `${docsTotalCount} document(s) au dossier`}
                                </span>
                            )}
                        </div>
                    </Link>

                    {/* Carte 3 : Complétude du Dossier RH */}
                    <Link
                        href={route("profile.edit")}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div
                                    className={`p-2.5 rounded-lg border ${
                                        dossierComplet
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-[#FFF7ED] text-orange-600 border-[#FED7AA]"
                                    }`}
                                >
                                    <FolderOpen size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Complétude du Dossier
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {dossierCompletes} / {dossierTotal}{" "}
                                        éléments renseignés
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-600">
                                    Progression
                                </span>
                                <span
                                    className={
                                        dossierComplet
                                            ? "text-emerald-700"
                                            : "text-orange-600"
                                    }
                                >
                                    {dossierPct}%
                                </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all ${
                                        dossierComplet
                                            ? "bg-emerald-600"
                                            : "bg-[#004B87]"
                                    }`}
                                    style={{ width: `${dossierPct}%` }}
                                />
                            </div>
                        </div>

                        <div className="text-[11px]">
                            {dossierComplet ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <FileCheck2 size={13} />
                                    Dossier administratif complet
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <AlertCircle size={13} />
                                    {dossierManquants.length} élément(s)
                                    manquant(s) — Compléter
                                </span>
                            )}
                        </div>
                    </Link>

                    {/* Carte 4 : État Onboarding */}
                    <Link
                        href={route("onboarding.index")}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div
                                    className={`p-2.5 rounded-lg border ${
                                        onboardingStatut === "TERMINE"
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]"
                                    }`}
                                >
                                    <Rocket size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        État Onboarding
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {onboardingLibelle} ({onboardingFaites}/
                                        {onboardingTotal})
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-600">
                                    Avancement parcours
                                </span>
                                <span
                                    className={
                                        onboardingStatut === "TERMINE"
                                            ? "text-emerald-700"
                                            : "text-[#D97706]"
                                    }
                                >
                                    {onboardingPct}%
                                </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all ${
                                        onboardingStatut === "TERMINE"
                                            ? "bg-emerald-600"
                                            : "bg-indigo-600"
                                    }`}
                                    style={{ width: `${onboardingPct}%` }}
                                />
                            </div>
                        </div>

                        <div className="text-[11px] truncate">
                            {onboardingStatut === "TERMINE" ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <CheckCircle2 size={13} />
                                    Parcours d'intégration validé
                                </span>
                            ) : (
                                <span className="text-slate-600">
                                    Prochaine étape :{" "}
                                    <strong className="text-slate-800">
                                        {prochaineEtapeOnboarding ||
                                            "Consulter le parcours"}
                                    </strong>
                                </span>
                            )}
                        </div>
                    </Link>

                    {/* Carte : Documents à lire (même gabarit que Dossier RH & Onboarding) */}
                    <Link
                        href={hrefDocuments}
                        className="phaos-card group hover:border-orange-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div
                                    className={`p-2.5 rounded-lg border ${
                                        a_lire_approuver_count === 0
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-orange-50 text-orange-600 border-orange-200"
                                    }`}
                                >
                                    <BookOpen size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-phaos-navy group-hover:text-orange-600">
                                        Documents à lire
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        {docsLusCount} / {docsTotalCount}{" "}
                                        traités
                                    </p>
                                </div>
                            </div>
                            <ArrowRight
                                size={16}
                                className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-transform"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-600">
                                    Lecture & approbation
                                </span>
                                <span
                                    className={
                                        a_lire_approuver_count === 0
                                            ? "text-emerald-700"
                                            : "text-orange-600"
                                    }
                                >
                                    {docsLecturePct}%
                                </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all ${
                                        a_lire_approuver_count === 0
                                            ? "bg-emerald-600"
                                            : "bg-[#004B87]"
                                    }`}
                                    style={{ width: `${docsLecturePct}%` }}
                                />
                            </div>
                        </div>

                        <div className="text-[11px]">
                            {a_lire_approuver_count > 0 ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-orange-600">
                                    <AlertCircle size={13} />
                                    {a_lire_approuver_count} document(s) à lire
                                    ou approuver
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <CheckCircle2 size={13} />
                                    Tout est lu ({
                                        signes_telechargeables_count
                                    }{" "}
                                    signé(s))
                                </span>
                            )}
                        </div>
                    </Link>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
