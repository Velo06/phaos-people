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

export default function ValidationsAbsences({ demandes = [], filtre = 'a_traiter', circuitComplet = [] }) {
    const { flash, errors } = usePage().props;
    const [commentaires, setCommentaires] = useState({});

    const changerFiltre = (nouveauFiltre) => {
        router.get(
            route('absences.validations.index'),
            { filtre: nouveauFiltre },
            { preserveState: true, preserveScroll: true }
        );
    };

    const traiterDemande = (idDemande, decision) => {
        const commentaire = commentaires[idDemande] || '';
        if (decision === 'REFUSER' && !commentaire.trim()) {
            alert('Veuillez saisir un motif de refus dans le champ commentaire.');
            return;
        }

        router.post(
            route('absences.validations.traiter', idDemande),
            { decision, commentaire },
            {
                preserveScroll: true,
                onSuccess: () =>
                    setCommentaires((prev) => ({
                        ...prev,
                        [idDemande]: '',
                    })),
            }
        );
    };

    return (
        <AuthenticatedLayout>
            <Head title="Validation des Absences - PHAOS PEOPLE" />

            <div className="max-w-6xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Validation des Demandes d'Absence
                        </h1>
                        <p className="text-xs text-slate-500">
                            Traitez les demandes en attente à votre niveau de responsabilité dans le circuit.
                        </p>
                    </div>

                    {/* Filtres À valider / Historique */}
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

                {/* Bandeau du circuit actif */}
                {circuitComplet.length > 0 && (
                    <div className="phaos-card py-3 px-4 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-phaos-navy uppercase mr-2">Circuit actif :</span>
                        {circuitComplet.map((etape, idx) => (
                            <React.Fragment key={etape.id}>
                                <span className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#004B87] font-semibold">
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

                {/* Liste des demandes */}
                {demandes.length === 0 ? (
                    <div className="phaos-card text-center py-10 text-xs text-slate-500">
                        Aucune demande d'absence dans cette vue.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {demandes.map((d) => (
                            <div key={d.id} className="phaos-card space-y-4">
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-phaos-navy">
                                                {d.collaborateur}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                                                {d.type_absence}
                                                {d.type_permission ? ` — ${d.type_permission}` : ''}
                                            </span>

                                            {d.hors_delai && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
                                                    <AlertTriangle size={12} />
                                                    En retard (hors délai)
                                                </span>
                                            )}
                                        </div>

                                        <div className="text-xs text-slate-600 mt-1">
                                            Du <strong>{d.date_debut}</strong> au <strong>{d.date_fin}</strong> (
                                            <strong>{d.nombre_jours} jour(s)</strong>)
                                            {d.heure_debut && d.heure_fin && (
                                                <span>
                                                    {' '}
                                                    • De <strong>{d.heure_debut}</strong> à{' '}
                                                    <strong>{d.heure_fin}</strong>
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="text-right space-y-1">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                            <Clock size={12} />
                                            {d.etape_courante
                                                ? `Étape ${d.etape_courante.ordre} : ${d.etape_courante.libelle}`
                                                : d.statut_libelle}
                                        </span>
                                    </div>
                                </div>

                                {/* Détails intérim, passation, motif, pièce jointe */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700">
                                    <div>
                                        <span className="text-slate-400 block">Intérim</span>
                                        <strong>{d.interim || 'Non renseigné'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block">Passation</span>
                                        <strong>{d.passation || 'Aucune consigne'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block">Justificatif</span>
                                        {d.piece_jointe ? (
                                            <a
                                                href={`/storage/${d.piece_jointe.replace(/^\/+/, '')}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 font-semibold text-[#004B87] hover:underline"
                                            >
                                                <span>Voir la pièce jointe</span>
                                                <ExternalLink size={12} />
                                            </a>
                                        ) : (
                                            <span className="text-slate-400">Aucun fichier</span>
                                        )}
                                    </div>
                                </div>

                                {d.motif && (
                                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                                        <span className="font-bold text-slate-500">Motif : </span>
                                        {d.motif}
                                    </div>
                                )}

                                {/* Zone de décision si la demande est à l'étape du responsable connecté */}
                                {d.peut_agir && (
                                    <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                        <input
                                            type="text"
                                            className="phaos-input text-xs flex-1"
                                            placeholder="Commentaire (optionnel pour valider, obligatoire pour refuser)..."
                                            value={commentaires[d.id] || ''}
                                            onChange={(e) =>
                                                setCommentaires((prev) => ({
                                                    ...prev,
                                                    [d.id]: e.target.value,
                                                }))
                                            }
                                        />

                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => traiterDemande(d.id, 'VALIDER')}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                                            >
                                                <CheckCircle2 size={14} />
                                                <span>Valider</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => traiterDemande(d.id, 'REFUSER')}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                                            >
                                                <XCircle size={14} />
                                                <span>Refuser</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}