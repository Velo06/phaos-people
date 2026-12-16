import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Clock, FileCheck, Search, Send, ShieldCheck } from 'lucide-react';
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

export default function TransmissionsDirection({
    documents = [],
    compteurs = { a_transmettre: 0, transmis: 0, signes: 0 },
    filters = { statut: 'APPROUVE_COLLABORATEUR', search: '' },
}) {
    const { flash } = usePage().props;
    const [search, setSearch] = useState(filters.search || '');
    const [statut, setStatut] = useState(filters.statut || 'APPROUVE_COLLABORATEUR');
    const [sendingId, setSendingId] = useState(null);

    const appliquerFiltres = (nouveauStatut = statut, nouvelleRecherche = search) => {
        router.get(
            route('rh.documents.transmissions'),
            { statut: nouveauStatut, search: nouvelleRecherche },
            { preserveState: true, replace: true }
        );
    };

    const handleTransmettre = (doc) => {
        setSendingId(doc.id);
        router.post(
            route('collaborateurs.documents.transmettre-direction', {
                idPersonnel: doc.id_personnel,
                idDocument: doc.id,
            }),
            {},
            {
                preserveScroll: true,
                onFinish: () => setSendingId(null),
            }
        );
    };

    return (
        <AuthenticatedLayout>
            <Head title="Transmissions Direction — Documents Entreprise" />

            <div className="max-w-6xl mx-auto space-y-6 pb-14">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            Suivi & Transmission des Documents à la Direction
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Contrôlez les documents lus et approuvés par les collaborateurs puis transmettez-les pour signature.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                            À transmettre : {compteurs.a_transmettre}
                        </span>
                        <span className="px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-sky-800 font-bold">
                            Chez Direction : {compteurs.transmis}
                        </span>
                        <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                            Signés : {compteurs.signes}
                        </span>
                    </div>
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

                {/* Filtres */}
                <div className="phaos-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        {[
                            { value: 'APPROUVE_COLLABORATEUR', label: 'Approuvés (À transmettre)' },
                            { value: 'TRANSMIS_DIRECTION', label: 'Transmis Direction' },
                            { value: 'SIGNE_DIRECTION', label: 'Signés' },
                            { value: 'GENERE', label: 'En attente collaborateur' },
                            { value: 'TOUS', label: 'Tous' },
                        ].map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                onClick={() => {
                                    setStatut(tab.value);
                                    appliquerFiltres(tab.value, search);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    statut === tab.value
                                        ? 'bg-phaos-navy text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            appliquerFiltres(statut, search);
                        }}
                        className="flex items-center gap-2"
                    >
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Collaborateur, matricule, document..."
                                className="phaos-input text-xs pl-8 py-1.5 w-60"
                            />
                        </div>
                        <button type="submit" className="phaos-btn-primary text-xs py-1.5 px-3">
                            Filtrer
                        </button>
                    </form>
                </div>

                {/* Liste des documents */}
                {documents.length === 0 ? (
                    <div className="phaos-card text-center py-10 text-xs text-slate-500">
                        Aucun document trouvé pour ce filtre.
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
                                            <Link
                                                href={route('collaborateurs.dossier.show', doc.id_personnel)}
                                                className="text-xs font-semibold text-slate-800 hover:text-orange-600 hover:underline"
                                            >
                                                {doc.collaborateur} ({doc.matricule})
                                            </Link>
                                            <span className="text-[11px] text-slate-500">
                                                — {doc.poste} ({doc.departement})
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                                            {doc.date_approbation ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                                    <CheckCircle2 size={12} />
                                                    Lu & approuvé le {doc.date_approbation}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                                    <Clock size={12} />
                                                    En attente d’approbation collaborateur
                                                </span>
                                            )}

                                            {doc.date_transmission_direction && (
                                                <span className="text-[#EA580C] font-semibold">
                                                    • Transmis le {doc.date_transmission_direction}
                                                </span>
                                            )}

                                            {doc.date_signature_direction && (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                                    <ShieldCheck size={12} />
                                                    • Signé le {doc.date_signature_direction}
                                                </span>
                                            )}
                                        </div>

                                        {/* Informations remplies par le collaborateur */}
                                        {/* {champsRemplis.length > 0 && (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {champsRemplis.map((v) => (
                                                    <span
                                                        key={v.cle}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 text-[11px]"
                                                    >
                                                        <span className="font-semibold text-slate-500">
                                                            {v.libelle || v.cle} :
                                                        </span>
                                                        <span className="font-bold text-slate-800">
                                                            {v.valeur || '—'}
                                                        </span>
                                                    </span>
                                                ))}
                                            </div>
                                        )} */}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {doc.statut_circuit === 'APPROUVE_COLLABORATEUR' && (
                                            <button
                                                type="button"
                                                disabled={sendingId === doc.id}
                                                onClick={() => handleTransmettre(doc)}
                                                className="phaos-btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4 disabled:opacity-50"
                                            >
                                                <Send size={13} />
                                                <span>
                                                    {sendingId === doc.id
                                                        ? 'Transmission...'
                                                        : 'Transmettre à la Direction'}
                                                </span>
                                            </button>
                                        )}

                                        {doc.statut_circuit === 'TRANSMIS_DIRECTION' && (
                                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFF7ED] text-sky-800 text-xs font-bold">
                                                <FileCheck size={13} />
                                                En attente signature Direction
                                            </span>
                                        )}

                                        {doc.statut_circuit === 'SIGNE_DIRECTION' && (
                                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                                                <ShieldCheck size={13} />
                                                Signé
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