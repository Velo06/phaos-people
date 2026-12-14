import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Eye,
    FolderOpen,
    GraduationCap,
    Phone,
    User,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import TabIdentite from './Partials/TabIdentite';
import TabContactsUrgence from './Partials/TabContactsUrgence';
import TabCarriereContrats from './Partials/TabCarriereContrats';
import TabQualifications from './Partials/TabQualifications';
import '@/../css/collaborateur.css';

const ONGLETS = [
    { id: 'identite', label: 'Identité', icon: User },
    { id: 'contacts', label: 'Contacts & urgence', icon: Phone },
    { id: 'carriere', label: 'Carrière & contrats', icon: Briefcase },
    { id: 'qualifications', label: 'Diplômes, compétences & langues', icon: GraduationCap },
];

export default function CollaborateurDetail({
    personnel = {},
    permissions = { peut_editer: false, peut_voir_dossier: false },
    postesDisponibles = [],
    departementsDisponibles = [],
    managersDisponibles = [],
    situationsMatrimoniales = [],
    referentiels = {},
}) {
    const { flash, errors } = usePage().props;
    const [activeTab, setActiveTab] = useState('identite');

    const peutEditer = Boolean(permissions?.peut_editer);
    const peutVoirDossier = Boolean(permissions?.peut_voir_dossier);

    const nomComplet =
        personnel.prenom && personnel.nom
            ? `${personnel.prenom} ${personnel.nom}`
            : 'Fiche Collaborateur';
    const estRh = Boolean(permissions?.est_rh);
    const hrefRetour = permissions?.url_retour || (estRh ? '/collaborateurs' : '/mon-equipe');
    const labelRetour = estRh
        ? 'Retour à la liste des collaborateurs'
        : 'Retour à la liste de mon équipe';

    return (
        <AuthenticatedLayout>
            <Head title={`Détail - ${nomComplet}`} />

            <div className="max-w-5xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-4">
                    <div>
                        <Link
                            href={hrefRetour}
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
                        >
                            <ArrowLeft size={13} />
                            <span>{labelRetour}</span>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-xl font-bold text-phaos-navy">{nomComplet}</h1>
                            {/* {!peutEditer && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    <Eye size={12} />
                                    Lecture seule
                                </span>
                            )} */}
                        </div>

                        <p className="text-xs text-slate-500">
                            Matricule :{' '}
                            <strong className="text-slate-700">{personnel.matricule || 'N/A'}</strong> —{' '}
                            {personnel.poste_actuel?.libelle || 'Collaborateur'}
                        </p>
                    </div>

                    {personnel.id && peutVoirDossier && (
                        <Link
                            href={route('collaborateurs.dossier.show', personnel.id)}
                            className="phaos-btn-primary inline-flex items-center gap-2 text-xs font-bold self-start sm:self-auto"
                        >
                            <FolderOpen size={16} />
                            <span>Ouvrir le dossier</span>
                        </Link>
                    )}
                </div>

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                {Object.keys(errors || {}).length > 0 && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold space-y-1">
                        {Object.values(errors).map((err, i) => (
                            <div key={i}>{err}</div>
                        ))}
                    </div>
                )}

                {/* Barre d'onglets (sans Compte & sécurité) */}
                <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                    {ONGLETS.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                    isActive
                                        ? 'bg-white text-phaos-navy shadow-sm border border-slate-200/80'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                                }`}
                            >
                                <Icon size={15} />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Contenu de l'onglet actif */}
                {activeTab === 'identite' && (
                    <TabIdentite
                        personnel={personnel}
                        situationsMatrimoniales={situationsMatrimoniales}
                        peutEditer={peutEditer}
                    />
                )}

                {activeTab === 'contacts' && (
                    <TabContactsUrgence personnel={personnel} peutEditer={peutEditer} />
                )}

                {activeTab === 'carriere' && (
                    <TabCarriereContrats
                        personnel={personnel}
                        postesDisponibles={postesDisponibles}
                        departementsDisponibles={departementsDisponibles}
                        managersDisponibles={managersDisponibles}
                        peutEditer={peutEditer}
                    />
                )}

                {activeTab === 'qualifications' && (
                    <TabQualifications
                        personnel={personnel}
                        referentiels={referentiels}
                        peutEditer={peutEditer}
                    />
                )}
            </div>
        </AuthenticatedLayout>
    );
}