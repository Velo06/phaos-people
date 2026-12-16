import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, FileText } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

const VARIABLES_SYSTEME = new Set([
    'nom',
    'prenom',
    'nom_complet',
    'matricule',
    'poste',
    'departement',
    'date_entree',
    'date_generation',
    'date_lecture',
    'date_approbation',
    'signataire_direction',
    'date_signature',
]);

export default function FormulaireDocument({ personnel, document, apercuTexte }) {
    const { flash, errors } = usePage().props;

    const variablesModifiables = (document.variables || []).filter(
        (v) => !VARIABLES_SYSTEME.has(String(v.cle || '').toLowerCase())
    );

    const [valeurs, setValeurs] = useState(() => {
        const initial = {};
        variablesModifiables.forEach((v) => {
            initial[v.cle] = v.valeur ?? '';
        });
        return initial;
    });

    const [submitting, setSubmitting] = useState(false);
    const tousChampsRemplis = variablesModifiables.every((variable) => {
        const val = valeurs[variable.cle];
        return val !== undefined && val !== null && String(val).trim() !== '';
    });

    const handleChange = (cle, value) => {
        setValeurs((prev) => ({
            ...prev,
            [cle]: value,
        }));
    };

    const handleLireEtApprouver = (e) => {
        e.preventDefault();
        setSubmitting(true);

        router.post(
            route('collaborateur.documents.approuver', {
                idPersonnel: personnel.id,
                idDocument: document.id,
            }),
            {
                variables: valeurs,
            },
            {
                preserveScroll: true,
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const estDejaApprouve = Boolean(document.date_approbation);
    const variablesUniques = [];
    const clesVues = new Set();

    for (const v of variablesModifiables) {
        const cleNorm = String(v.cle || '').trim().toLowerCase();
        if (!cleNorm || clesVues.has(cleNorm)) continue;
        clesVues.add(cleNorm);
        variablesUniques.push(v);
    }

    return (
        <AuthenticatedLayout>
            <Head title={`Document — ${document.type_document?.libelle || 'Formulaire'}`} />

            <div className="max-w-3xl mx-auto space-y-6 pb-14">
                <div className="border-b border-slate-200 pb-4 space-y-1">
                    <Link
                        href={route('collaborateurs.dossier.show', personnel.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-phaos-navy"
                    >
                        <ArrowLeft size={14} />
                        <span>Retour au dossier numérique</span>
                    </Link>

                    <div className="flex items-center gap-2 pt-1">
                        <FileText size={18} className="text-phaos-navy" />
                        <h1 className="text-xl font-bold text-phaos-navy">
                            {document.type_document?.libelle || 'Document entreprise'}
                        </h1>
                    </div>

                    <p className="text-xs text-slate-500">
                        Collaborateur : <strong className="text-slate-700">{personnel.prenom} {personnel.nom}</strong> —{' '}
                        Matricule : <strong className="text-slate-700">{personnel.matricule || 'N/A'}</strong>
                    </p>
                </div>

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-medium">
                        {flash.error}
                    </div>
                )}

                {Object.keys(errors || {}).length > 0 && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs space-y-1">
                        {Object.values(errors).map((err, idx) => (
                            <p key={idx}>• {err}</p>
                        ))}
                    </div>
                )}

                <div className="phaos-card flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                        {document.chemin_fichier && (
                            <div className="phaos-card space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                        Aperçu du document en lecture seule
                                    </h2>
                                    {estDejaApprouve && (
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                                            <CheckCircle2 size={14} />
                                            Document déjà approuvé
                                        </span>
                                    )}
                                </div>

                                <div className="max-h-72 overflow-y-auto rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs leading-relaxed text-slate-700 whitespace-pre-line select-none">
                                    {apercuTexte || 'Aperçu texte indisponible pour ce document.'}
                                </div>
                            </div>
                        )}
                    </div>

                    {estDejaApprouve && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                            <CheckCircle2 size={14} />
                            Document déjà approuvé
                        </span>
                    )}
                </div>

                <form onSubmit={handleLireEtApprouver} className="phaos-card space-y-5">
                    <div className="border-b border-slate-200 pb-3">
                        <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                            Informations à compléter avant approbation
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Renseignez les champs ci-dessous puis cliquez sur « Lire et approuver ».
                        </p>
                    </div>

                    {variablesModifiables.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                            Aucune variable supplémentaire à saisir manuellement pour ce document.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {variablesModifiables.map((variable) => {
                                const inputType = variable.type === 'date' ? 'date' : 'text';

                                return (
                                    <div key={variable.cle} className="space-y-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            {variable.libelle || variable.cle}
                                        </label>
                                        <input
                                            type={inputType}
                                            disabled={estDejaApprouve}
                                            value={valeurs[variable.cle] ?? ''}
                                            onChange={(e) => handleChange(variable.cle, e.target.value)}
                                            className="phaos-input text-xs py-2 w-full disabled:bg-slate-100"
                                            placeholder={`Saisir ${variable.libelle || variable.cle}`}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                        <Link
                            href={route('collaborateurs.dossier.show', personnel.id)}
                            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                            Retour
                        </Link>

                        {!estDejaApprouve && (
                            <button
                                type="submit"
                                disabled={submitting || !tousChampsRemplis}
                                className="phaos-btn-primary text-xs py-2.5 px-5 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {submitting ? 'Validation en cours...' : 'Lire et approuver'}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}