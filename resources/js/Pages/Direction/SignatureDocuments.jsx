import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { CheckCircle2, FileSignature, ShieldCheck, Upload } from 'lucide-react';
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

export default function SignatureDocuments({
    documents = [],
    signataire = null,
    filters = { statut: 'TRANSMIS_DIRECTION', search: '' },
}) {
    const { flash, errors } = usePage().props;
    const [signatureFile, setSignatureFile] = useState(null);
    const [uploadingSig, setUploadingSig] = useState(false);
    const [signingId, setSigningId] = useState(null);
    const [statut, setStatut] = useState(filters.statut || 'TRANSMIS_DIRECTION');

    const handleUploadSignature = (e) => {
        e.preventDefault();
        if (!signatureFile) return;

        const formData = new FormData();
        formData.append('signature', signatureFile);

        setUploadingSig(true);
        router.post(route('direction.signature.store'), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setSignatureFile(null),
            onFinish: () => setUploadingSig(false),
        });
    };

    const handleSigner = (doc) => {
        setSigningId(doc.id);
        router.post(
            route('direction.documents.signer', {
                idPersonnel: doc.id_personnel,
                idDocument: doc.id,
            }),
            {},
            {
                preserveScroll: true,
                onFinish: () => setSigningId(null),
            }
        );
    };

    const changerFiltreStatut = (nouveauStatut) => {
        setStatut(nouveauStatut);
        router.get(
            route('direction.documents.index'),
            { statut: nouveauStatut },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AuthenticatedLayout>
            <Head title="Direction — Signature des Documents" />

            <div className="max-w-6xl mx-auto space-y-6 pb-14">
                <div className="border-b border-slate-200 pb-4">
                    <h1 className="text-xl font-bold text-phaos-navy">
                        Signature Électronique — Documents Entreprise
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Vérifiez les informations validées par les collaborateurs et apposez la signature de la Direction.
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
                        {Object.values(errors).map((err, i) => (
                            <p key={i}>• {err}</p>
                        ))}
                    </div>
                )}

                {/* Configuration de la signature de la Direction */}
                <div className="phaos-card flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                Ma signature officielle ({signataire?.nom_complet || 'Direction'})
                            </h2>
                            {signataire?.a_signature ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    <CheckCircle2 size={12} />
                                    Signature configurée
                                </span>
                            ) : (
                                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                                    Signature requise avant de signer
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500">
                            Format PNG (fond transparent recommandé) ou JPG, max 2 Mo.
                        </p>
                    </div>

                    <form onSubmit={handleUploadSignature} className="flex flex-wrap items-center gap-2">
                        <input
                            type="file"
                            accept=".png,.jpg,.jpeg"
                            onChange={(e) => setSignatureFile(e.target.files?.[0] || null)}
                            className="text-xs text-slate-600"
                        />
                        <button
                            type="submit"
                            disabled={!signatureFile || uploadingSig}
                            className="phaos-btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-3 disabled:opacity-50"
                        >
                            <Upload size={13} />
                            <span>{uploadingSig ? 'Envoi...' : 'Enregistrer ma signature'}</span>
                        </button>
                    </form>
                </div>

                {/* Filtres onglets */}
                <div className="flex items-center gap-2">
                    {[
                        { value: 'TRANSMIS_DIRECTION', label: 'À signer' },
                        { value: 'SIGNE_DIRECTION', label: 'Déjà signés' },
                        { value: 'TOUS', label: 'Tous' },
                    ].map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => changerFiltreStatut(tab.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                statut === tab.value
                                    ? 'bg-phaos-navy text-white'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Liste des documents */}
                {documents.length === 0 ? (
                    <div className="phaos-card text-center py-10 text-xs text-slate-500">
                        Aucun document dans cette catégorie.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {documents.map((doc) => {
                            const champsRemplis = (doc.variables || []).filter(
                                (v) => !VARIABLES_SYSTEME.has(String(v.cle || '').toLowerCase())
                            );

                            return (
                                <div
                                    key={doc.id}
                                    className="phaos-card flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                                >
                                    <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-sm text-phaos-navy">
                                                {doc.type_document}
                                            </span>
                                            <span className="text-xs text-slate-500">•</span>
                                            <span className="text-xs font-semibold text-slate-800">
                                                {doc.collaborateur} ({doc.matricule})
                                            </span>
                                            <span className="text-[11px] text-slate-500">
                                                — {doc.poste} ({doc.departement})
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                                            {doc.date_approbation && (
                                                <span>Approuvé par le collaborateur le {doc.date_approbation}</span>
                                            )}
                                            {doc.date_transmission_direction && (
                                                <span>• Transmis par RH le {doc.date_transmission_direction}</span>
                                            )}
                                            {doc.date_signature_direction && (
                                                <span className="font-bold text-emerald-700">
                                                    • Signé le {doc.date_signature_direction}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {doc.statut_circuit === 'TRANSMIS_DIRECTION' && (
                                            <button
                                                type="button"
                                                disabled={!signataire?.a_signature || signingId === doc.id}
                                                onClick={() => handleSigner(doc)}
                                                title={
                                                    !signataire?.a_signature
                                                        ? 'Enregistrez d’abord votre signature ci-dessus'
                                                        : 'Signer ce document'
                                                }
                                                className="phaos-btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <FileSignature size={14} />
                                                <span>
                                                    {signingId === doc.id ? 'Signature...' : 'Signer le document'}
                                                </span>
                                            </button>
                                        )}

                                        {doc.statut_circuit === 'SIGNE_DIRECTION' && (
                                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                                                <ShieldCheck size={14} />
                                                Document signé
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}