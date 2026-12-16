import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    Clock,
    ExternalLink,
    XCircle,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

export default function ValidationsAbsences({
    demandes = [],
    filtre = 'a_traiter',
    circuitComplet = [],
    departements = [],
    postes = [],
    filtres = {},
}) {
    const { flash, errors } = usePage().props;

    // ID de la demande dont le formulaire de refus est ouvert
    const [refusEnCoursId, setRefusEnCoursId] = useState(null);
    const [commentaireRefus, setCommentaireRefus] = useState('');
    const [erreurLocaleRefus, setErreurLocaleRefus] = useState('');
    const [traitementId, setTraitementId] = useState(null);

    // État des filtres
    const [values, setValues] = useState({
        filtre: filtre || 'a_traiter',
        date_min: filtres?.date_min || '',
        date_max: filtres?.date_max || '',
        departement_id: filtres?.departement_id || '',
        poste_id: filtres?.poste_id || '',
        recherche: filtres?.recherche || '',
    });

    const appliquerFiltres = (nextValues) => {
        const payload = Object.fromEntries(
            Object.entries(nextValues).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get(route('absences.validations.index'), payload, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const reinitialiserFiltres = () => {
        const currentFiltre = values.filtre || filtre || 'a_traiter';
        const reset = {
            filtre: currentFiltre,
            date_min: '',
            date_max: '',
            departement_id: '',
            poste_id: '',
            recherche: '',
        };
        setValues(reset);
        router.get(
            route('absences.validations.index'),
            { filtre: currentFiltre },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const changerFiltre = (nouveauFiltre) => {
        setRefusEnCoursId(null);
        setCommentaireRefus('');
        setErreurLocaleRefus('');

        const next = { ...values, filtre: nouveauFiltre };
        setValues(next);
        appliquerFiltres(next);
    };

    const validerDemande = (idDemande) => {
        setTraitementId(idDemande);
        router.post(
            route('absences.validations.traiter', idDemande),
            { decision: 'VALIDER', commentaire: '' },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (refusEnCoursId === idDemande) {
                        setRefusEnCoursId(null);
                        setCommentaireRefus('');
                    }
                },
                onFinish: () => setTraitementId(null),
            }
        );
    };

    const ouvrirRefus = (idDemande) => {
        setRefusEnCoursId(idDemande);
        setCommentaireRefus('');
        setErreurLocaleRefus('');
    };

    const annulerRefus = () => {
        setRefusEnCoursId(null);
        setCommentaireRefus('');
        setErreurLocaleRefus('');
    };

    const confirmerRefus = (idDemande) => {
        if (!commentaireRefus.trim()) {
            setErreurLocaleRefus('Veuillez saisir un motif de refus.');
            return;
        }

        setErreurLocaleRefus('');
        setTraitementId(idDemande);

        router.post(
            route('absences.validations.traiter', idDemande),
            {
                decision: 'REFUSER',
                commentaire: commentaireRefus.trim(),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRefusEnCoursId(null);
                    setCommentaireRefus('');
                },
                onFinish: () => setTraitementId(null),
            }
        );
    };

    return (
        <AuthenticatedLayout>
            <Head title="Validation des Absences - PHAOS PEOPLE" />

            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                {/* En-tête + Onglets */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Validation des Demandes d'Absence
                        </h1>
                        <p className="text-xs text-slate-500">
                            Traitez les demandes en attente à votre niveau de responsabilité dans le circuit.
                        </p>
                    </div>

                    {/* Onglets À valider / Historique */}
                    <div className="flex gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 w-fit">
                        <button
                            type="button"
                            onClick={() => changerFiltre('a_traiter')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                filtre === 'a_traiter'
                                    ? 'bg-white text-phaos-navy shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            À valider
                        </button>
                        <button
                            type="button"
                            onClick={() => changerFiltre('historique')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                filtre === 'historique'
                                    ? 'bg-white text-phaos-navy shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Historique / Traitées
                        </button>
                    </div>
                </div>

                {/* Barre de filtres */}
                <div className="phaos-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div className="lg:col-span-2">
                        <label className="phaos-label">Recherche (nom, prénom, matricule, motif...)</label>
                        <input
                            type="text"
                            value={values.recherche}
                            onChange={(e) => {
                                const next = { ...values, recherche: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            placeholder="Ex. Rakoto, PH-2026-0001, congé..."
                            className="phaos-input text-xs"
                        />
                    </div>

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
                        <label className="phaos-label">Date min</label>
                        <input
                            type="date"
                            value={values.date_min}
                            onChange={(e) => {
                                const next = { ...values, date_min: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            className="phaos-input text-xs"
                        />
                    </div>

                    <div>
                        <label className="phaos-label">Date max</label>
                        <input
                            type="date"
                            value={values.date_max}
                            onChange={(e) => {
                                const next = { ...values, date_max: e.target.value };
                                setValues(next);
                                appliquerFiltres(next);
                            }}
                            className="phaos-input text-xs"
                        />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-6 flex justify-end">
                        <button
                            type="button"
                            onClick={reinitialiserFiltres}
                            className="text-xs font-semibold text-slate-600 hover:text-phaos-orange px-3 py-1.5"
                        >
                            Réinitialiser les filtres
                        </button>
                    </div>
                </div>

                {/* Bandeau du circuit actif */}
                {circuitComplet.length > 0 && (
                    <div className="phaos-card py-3 px-4 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-phaos-navy uppercase mr-2">Circuit actif :</span>
                        {circuitComplet.map((etape, idx) => (
                            <React.Fragment key={etape.id}>
                                <span className="px-2.5 py-1 rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-slate-600 font-semibold">
                                    {etape.ordre}. {etape.libelle}
                                </span>
                                {idx < circuitComplet.length - 1 && (
                                    <ArrowRight size={14} className="text-slate-400" />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                )}

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm font-medium">
                        {flash.error}
                    </div>
                )}

                {errors?.commentaire && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold">
                        {errors.commentaire}
                    </div>
                )}

                {/* Tableau des demandes */}
                <div className="phaos-card p-0 overflow-hidden">
                    {demandes.length === 0 ? (
                        <div className="text-center py-12 text-xs text-slate-500">
                            Aucune demande d'absence dans cette vue.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 font-bold">Collaborateur</th>
                                        <th className="py-3 px-4 font-bold">Type & Détails</th>
                                        <th className="py-3 px-4 font-bold">Période / Durée</th>
                                        <th className="py-3 px-4 font-bold">Intérim & Passation</th>
                                        <th className="py-3 px-4 font-bold">Étape / Statut</th>
                                        <th className="py-3 px-4 font-bold text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {demandes.map((d) => {
                                        const enCours = traitementId === d.id;
                                        const modeRefus = refusEnCoursId === d.id;

                                        return (
                                            <React.Fragment key={d.id}>
                                                <tr className="hover:bg-slate-50/70 transition-colors align-top">
                                                    {/* Collaborateur */}
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-bold text-phaos-navy">
                                                            {d.collaborateur}
                                                        </div>
                                                        {d.matricule && (
                                                            <div className="text-[11px] text-slate-500">
                                                                {d.matricule}
                                                            </div>
                                                        )}
                                                        {(d.departement || d.poste) && (
                                                            <div className="text-[11px] text-slate-400">
                                                                {[d.departement, d.poste].filter(Boolean).join(' • ')}
                                                            </div>
                                                        )}
                                                        {d.hors_delai && (
                                                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                                                                <AlertTriangle size={11} />
                                                                En retard
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Type, motif et justificatif */}
                                                    <td className="py-3.5 px-4 max-w-xs space-y-1">
                                                        <div className="font-semibold text-slate-800">
                                                            {d.type_absence}
                                                            {d.type_permission ? ` — ${d.type_permission}` : ''}
                                                        </div>
                                                        {d.motif && (
                                                            <p className="text-[11px] text-slate-600 line-clamp-2" title={d.motif}>
                                                                {d.motif}
                                                            </p>
                                                        )}
                                                        {d.piece_jointe && (
                                                            <a
                                                                href={`/storage/${d.piece_jointe.replace(/^\/+/, '')}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                                                            >
                                                                <span>Pièce jointe</span>
                                                                <ExternalLink size={11} />
                                                            </a>
                                                        )}
                                                    </td>

                                                    {/* Période & Durée */}
                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <div className="text-slate-700">
                                                            Du <strong>{d.date_debut}</strong>
                                                        </div>
                                                        <div className="text-slate-700">
                                                            Au <strong>{d.date_fin}</strong>
                                                        </div>
                                                        {d.heure_debut && d.heure_fin && (
                                                            <div className="text-[11px] text-amber-700 font-medium">
                                                                {d.heure_debut} - {d.heure_fin}
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Intérim & Passation */}
                                                    <td className="py-3.5 px-4 max-w-[200px] space-y-1">
                                                        <div className="text-slate-700">
                                                            <span className="text-slate-400">Intérim : </span>
                                                            <strong>{d.interim || '—'}</strong>
                                                        </div>
                                                        <div className="text-slate-600 text-[11px]">
                                                            <span className="text-slate-400">Passation : </span>
                                                            {d.passation || '—'}
                                                        </div>
                                                    </td>

                                                    {/* Étape / Statut */}
                                                    <td className="py-3.5 px-4">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                            <Clock size={12} />
                                                            {d.etape_courante
                                                                ? `Étape ${d.etape_courante.ordre} : ${d.etape_courante.libelle}`
                                                                : d.statut_libelle}
                                                        </span>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                        {d.peut_agir ? (
                                                            <div className="inline-flex items-center justify-end gap-2">
                                                                <button
                                                                    type="button"
                                                                    disabled={enCours}
                                                                    onClick={() => validerDemande(d.id)}
                                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                                                                >
                                                                    <CheckCircle2 size={14} />
                                                                    <span>Valider</span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    disabled={enCours}
                                                                    onClick={() => ouvrirRefus(d.id)}
                                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                                                                >
                                                                    <XCircle size={14} />
                                                                    <span>Refuser</span>
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-400 italic">
                                                                Aucune action requise
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>

                                                {/* Ligne de saisie obligatoire du commentaire en cas de refus */}
                                                {d.peut_agir && modeRefus && (
                                                    <tr className="bg-red-50/60 border-b border-red-200">
                                                        <td colSpan={6} className="py-3 px-4">
                                                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                                                <div className="flex-1">
                                                                    <label className="block text-[11px] font-bold text-red-800 mb-1">
                                                                        Motif du refus (obligatoire) *
                                                                    </label>
                                                                    <input
                                                                        type="text"
                                                                        autoFocus
                                                                        className="phaos-input text-xs border-red-300 focus:border-red-500"
                                                                        placeholder="Indiquez la raison du refus..."
                                                                        value={commentaireRefus}
                                                                        onChange={(e) => {
                                                                            setCommentaireRefus(e.target.value);
                                                                            if (erreurLocaleRefus) setErreurLocaleRefus('');
                                                                        }}
                                                                    />
                                                                    {erreurLocaleRefus && (
                                                                        <span className="text-[11px] font-semibold text-red-600 mt-1 block">
                                                                            {erreurLocaleRefus}
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="flex items-center gap-2 sm:pt-4 shrink-0">
                                                                    <button
                                                                        type="button"
                                                                        disabled={enCours}
                                                                        onClick={() => confirmerRefus(d.id)}
                                                                        className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold"
                                                                    >
                                                                        {enCours ? 'Envoi...' : 'Confirmer le refus'}
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={enCours}
                                                                        onClick={annulerRefus}
                                                                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                                                                    >
                                                                        Annuler
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}