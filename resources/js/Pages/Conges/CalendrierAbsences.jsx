import React, { useMemo, useState } from 'react';
import { Head, usePage, Link } from '@inertiajs/react';
import {
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    UserCheck,
    ArrowLeft
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function formatDateISO(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export default function CalendrierAbsences({
    absences = [],
    moisCourant: moisInitial,
    aujourdhui,
}) {
    const { auth } = usePage().props;
    const todayStr = aujourdhui || formatDateISO(new Date());

    const initialDate = useMemo(() => {
        if (moisInitial && /^\d{4}-\d{2}$/.test(moisInitial)) {
            const [y, m] = moisInitial.split('-').map(Number);
            return new Date(y, m - 1, 1);
        }
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    }, [moisInitial]);

    const [moisActif, setMoisActif] = useState(initialDate);
    const [filtreVue, setFiltreVue] = useState('tous'); // 'tous' | 'moi' | 'interims'
    const [jourSelectionne, setJourSelectionne] = useState(todayStr);

    const absencesFiltrees = useMemo(() => {
        return absences.filter((a) => {
            if (filtreVue === 'moi') return Boolean(a.est_moi);
            if (filtreVue === 'interims') return Boolean(a.est_mon_interim);
            return true;
        });
    }, [absences, filtreVue]);

    // Construction de la grille du mois (commençant le lundi)
    const cellulesCalendrier = useMemo(() => {
        const annee = moisActif.getFullYear();
        const mois = moisActif.getMonth();

        const premierJourMois = new Date(annee, mois, 1);
        const dernierJourMois = new Date(annee, mois + 1, 0);

        // Lundi = 0, Dimanche = 6
        const decalageDebut = (premierJourMois.getDay() + 6) % 7;
        const nbJoursMois = dernierJourMois.getDate();

        const cellules = [];

        for (let i = 0; i < decalageDebut; i++) {
            cellules.push({ dateStr: null, jour: null, horsMois: true });
        }

        for (let jour = 1; jour <= nbJoursMois; jour++) {
            const dObj = new Date(annee, mois, jour);
            const dateStr = formatDateISO(dObj);

            const evenementsJour = absencesFiltrees.filter(
                (abs) => abs.date_debut <= dateStr && abs.date_fin >= dateStr
            );

            cellules.push({
                dateStr,
                jour,
                horsMois: false,
                evenements: evenementsJour,
            });
        }

        while (cellules.length % 7 !== 0) {
            cellules.push({ dateStr: null, jour: null, horsMois: true });
        }

        return cellules;
    }, [moisActif, absencesFiltrees]);

    const evenementsJourSelectionne = useMemo(() => {
        if (!jourSelectionne) return [];
        return absencesFiltrees.filter(
            (abs) => abs.date_debut <= jourSelectionne && abs.date_fin >= jourSelectionne
        );
    }, [absencesFiltrees, jourSelectionne]);

    const libelleMois = useMemo(() => {
        return moisActif.toLocaleDateString('fr-FR', {
            month: 'long',
            year: 'numeric',
        });
    }, [moisActif]);

    const allerMoisPrecedent = () => {
        setMoisActif((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const allerMoisSuivant = () => {
        setMoisActif((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const allerAujourdhui = () => {
        const now = new Date();
        setMoisActif(new Date(now.getFullYear(), now.getMonth(), 1));
        setJourSelectionne(todayStr);
    };

    return (
        <AuthenticatedLayout user={auth?.user}>
            <Head title="Calendrier des Absences Validées - PHAOS PEOPLE" />
            <Link
                href={route('absences.en-cours')}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
            >
                <ArrowLeft size={13} />
                <span>Retour</span>
            </Link>
            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Calendrier des Absences Validées à Venir
                        </h1>
                        <p className="text-xs text-slate-500">
                            Visualisez les absences confirmées à venir, vos propres congés et les périodes d'intérim.
                        </p>
                    </div>

                    {/* Filtres */}
                    <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 w-fit">
                        {[
                            { id: 'tous', label: 'Toutes les absences' },
                            { id: 'moi', label: 'Mes absences' },
                            { id: 'interims', label: 'Mes intérims' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFiltreVue(tab.id)}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    filtreVue === tab.id
                                        ? 'bg-white text-phaos-navy shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Barre de navigation mensuelle & légende */}
                <div className="phaos-card py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={allerMoisPrecedent}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                            title="Mois précédent"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="min-w-[160px] text-center text-sm font-bold text-phaos-navy capitalize">
                            {libelleMois}
                        </div>
                        <button
                            type="button"
                            onClick={allerMoisSuivant}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                            title="Mois suivant"
                        >
                            <ChevronRight size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={allerAujourdhui}
                            className="ml-2 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                            Aujourd'hui
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-emerald-800">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                            Mes absences validées
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-orange-600">
                            <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" />
                            Collègues (validées)
                        </span>
                    </div>
                </div>

                {/* Grille principale : Calendrier + Détail du jour */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Calendrier mensuel */}
                    <div className="lg:col-span-8 phaos-card p-0 overflow-hidden">
                        <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                            {JOURS_SEMAINE.map((j) => (
                                <div key={j} className="py-2.5 px-2 text-center">
                                    {j}
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                            {cellulesCalendrier.map((cell, idx) => {
                                if (cell.horsMois) {
                                    return <div key={idx} className="min-h-[96px] bg-slate-50/40 p-1.5" />;
                                }

                                const estAujourdhui = cell.dateStr === todayStr;
                                const estSelectionne = cell.dateStr === jourSelectionne;

                                return (
                                    <button
                                        key={cell.dateStr}
                                        type="button"
                                        onClick={() => setJourSelectionne(cell.dateStr)}
                                        className={`min-h-[96px] p-1.5 text-left flex flex-col justify-between transition-colors ${
                                            estSelectionne
                                                ? 'bg-[#FFF7ED]/80 ring-1 ring-inset ring-[#004B87]'
                                                : 'hover:bg-slate-50/70'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <span
                                                className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                                                    estAujourdhui
                                                        ? 'bg-phaos-navy text-white'
                                                        : 'text-slate-700'
                                                }`}
                                            >
                                                {cell.jour}
                                            </span>

                                            {cell.evenements.length > 0 && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                                    {cell.evenements.length}
                                                </span>
                                            )}
                                        </div>

                                        <div className="mt-1 space-y-1 w-full">
                                            {cell.evenements.slice(0, 2).map((ev) => (
                                                <div
                                                    key={ev.id}
                                                    className={`truncate px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                                        ev.est_moi
                                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                            : 'bg-[#FFEDD5] text-orange-600 border border-[#FED7AA]'
                                                    }`}
                                                    title={`${ev.collaborateur} — ${ev.type_absence}`}
                                                >
                                                    {ev.est_moi ? 'Moi' : ev.collaborateur} : {ev.type_absence}
                                                </div>
                                            ))}

                                            {cell.evenements.length > 2 && (
                                                <div className="text-[10px] font-bold text-slate-500 pl-1">
                                                    +{cell.evenements.length - 2} autre(s)
                                                </div>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Panneau latéral : Détails du jour sélectionné */}
                    <div className="lg:col-span-4 phaos-card space-y-4">
                        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                            <CalendarIcon size={16} className="text-phaos-navy" />
                            <h2 className="text-sm font-bold text-phaos-navy">
                                Absences du {jourSelectionne || '—'}
                            </h2>
                        </div>

                        {evenementsJourSelectionne.length === 0 ? (
                            <p className="text-xs text-slate-500 py-6 text-center">
                                Aucune absence validée à venir prévue à cette date.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {evenementsJourSelectionne.map((ev) => (
                                    <div
                                        key={ev.id}
                                        className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                                            ev.est_moi
                                                ? 'bg-emerald-50/60 border-emerald-200'
                                                : 'bg-slate-50 border-slate-200'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-900">
                                                {ev.est_moi ? `${ev.collaborateur} (Moi)` : ev.collaborateur}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                                                Validé
                                            </span>
                                        </div>

                                        <div className="font-semibold text-orange-600">
                                            {ev.type_absence}
                                            {ev.type_permission ? ` — ${ev.type_permission}` : ''}
                                        </div>

                                        <div className="text-[11px] text-slate-600">
                                            Du <strong>{ev.date_debut}</strong> au <strong>{ev.date_fin}</strong>
                                            {ev.heure_debut && ev.heure_fin ? ` (${ev.heure_debut} - ${ev.heure_fin})` : ''}
                                        </div>

                                        {ev.interim && (
                                            <div className="inline-flex items-center gap-1 text-[11px] text-slate-700">
                                                <UserCheck size={12} className="text-slate-400" />
                                                <span>Intérim : <strong>{ev.interim}</strong></span>
                                            </div>
                                        )}

                                        {ev.passation && (
                                            <p className="text-[11px] text-slate-600 pt-1 border-t border-slate-200/70">
                                                Passation : {ev.passation}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
