import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Check,
    FolderOpen,
    GraduationCap,
    Lock,
    Pencil,
    Phone,
    User,
    X,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import '@/../css/collaborateur.css';

// Onglets identiques au menu Profil, sans "compte"
const ONGLETS = [
    { id: 'identite', label: 'Identité', icon: User },
    { id: 'contacts', label: 'Contacts & urgence', icon: Phone },
    { id: 'carriere', label: 'Carrière & contrats', icon: Briefcase },
    { id: 'qualifications', label: 'Diplômes, compétences & langues', icon: GraduationCap },
];

export default function CollaborateurDetail({
    personnel = {},
    postesDisponibles = [],
    departementsDisponibles = [],
    managersDisponibles = [],
    situationsMatrimoniales = [],
    referentiels = {},
}) {
    const { flash, errors } = usePage().props;

    const [activeTab, setActiveTab] = useState('identite');
    const [editModes, setEditModes] = useState({
        identite: false,
        contacts: false,
        carriere: false,
        qualifications: false,
    });
    const [savingTab, setSavingTab] = useState(null);

    const buildForms = (p) => ({
        identite: {
            nom: p.nom ?? '',
            prenom: p.prenom ?? '',
            sexe: p.sexe ?? '',
            date_naissance: p.date_naissance ? String(p.date_naissance).slice(0, 10) : '',
            lieu_naissance: p.lieu_naissance ?? '',
            id_situation_matrimoniale: p.id_situation_matrimoniale ?? p.situation_matrimoniale?.id ?? '',
            nbr_pers_charge:
                p.nbr_pers_charge !== null && p.nbr_pers_charge !== undefined
                    ? String(p.nbr_pers_charge)
                    : '0',
            cin: p.cin ?? p.CIN ?? '',
            faite_a: p.faite_a ?? '',
            faite_le: p.faite_le ? String(p.faite_le).slice(0, 10) : '',
        },
        contacts: {
            contact: p.contact ?? '',
            email: p.email ?? '',
            contact_pro: p.contact_pro ?? '',
            email_pro: p.email_pro ?? '',
            adresse_principale: p.adresse_principale ?? '',
            adresse_secondaire: p.adresse_secondaire ?? '',
            contacts_urgence: (p.contacts_urgence || []).map((cu) => ({
                id: cu.id,
                nom: cu.nom ?? '',
                relation: cu.relation ?? '',
                contact: cu.contact ?? '',
            })),
        },
        qualifications: {
            diplomes: (p.diplomes || []).map((d) => ({
                id: d.id,
                id_diplome: d.id_diplome ?? d.diplome?.id ?? '',
                libelle: d.diplome?.libelle || '—',
                id_filiere: d.id_filiere ?? d.filiere?.id ?? '',
                filiere: d.filiere?.libelle || '—',
                etablissement: d.etablissement ?? '',
                annee: d.annee ?? '',
            })),
            competences: (p.competences || []).map((comp) => ({
                id: comp.id,
                id_competence: comp.id_competence ?? comp.competence?.id ?? '',
                libelle: comp.competence?.descri || '—',
                niveau: comp.niveau ?? 1,
            })),
            langues: (p.langues || []).map((lang) => ({
                id: lang.id,
                id_langue: lang.id_langue ?? lang.langue?.id ?? '',
                libelle: lang.langue?.libelle || '—',
                niveau: lang.niveau ?? 1,
            })),
        },
        carriere: {
            matricule: p.matricule ?? '',
            id_poste_actuel: p.id_poste_actuel ?? p.poste_actuel?.id ?? '',
            id_departement: p.id_departement ?? p.departement?.id ?? '',
            id_chef_hierarchique: p.id_chef_hierarchique ?? p.chef_hierarchique?.id ?? '',
            date_entree: p.date_entree ? String(p.date_entree).slice(0, 10) : '',
            statut: p.statut ?? 'actif',
        },
        qualifications: {
            diplomes: (p.diplomes || []).map((d) => ({
                id: d.id,
                libelle: d.diplome?.libelle || '—',
                filiere: d.filiere?.libelle || '—',
                etablissement: d.etablissement ?? '',
                annee: d.annee ?? '',
            })),
            competences: (p.competences || []).map((comp) => ({
                id: comp.id,
                libelle: comp.competence?.descri || '—',
                niveau: comp.niveau ?? 1,
            })),
            langues: (p.langues || []).map((lang) => ({
                id: lang.id,
                libelle: lang.langue?.libelle || '—',
                niveau: lang.niveau ?? 1,
            })),
        },
    });

    const [forms, setForms] = useState(() => buildForms(personnel));

    useEffect(() => {
        setForms(buildForms(personnel));
    }, [personnel]);

    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('fr-FR');
    };

    const renderField = (label, value) => (
        <div>
            <span className="block text-slate-400 text-xs">{label}</span>
            <span className="font-medium text-slate-700">{value || '—'}</span>
        </div>
    );

    const renderInput = (label, value, onChange, type = 'text') => (
        <div>
            <label className="block text-slate-500 text-xs font-semibold mb-1">{label}</label>
            <input
                type={type}
                className="phaos-input text-sm"
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );

    const activerEdition = (tab) => {
        setForms((prev) => ({ ...prev, [tab]: buildForms(personnel)[tab] }));
        setEditModes((prev) => ({ ...prev, [tab]: true }));
    };

    const annulerEdition = (tab) => {
        setForms((prev) => ({ ...prev, [tab]: buildForms(personnel)[tab] }));
        setEditModes((prev) => ({ ...prev, [tab]: false }));
    };

    const sauvegarderOnglet = (tab, routeName) => {
        setSavingTab(tab);
        router.put(route(routeName, personnel.id), forms[tab], {
            preserveScroll: true,
            onSuccess: () => {
                setEditModes((prev) => ({ ...prev, [tab]: false }));
            },
            onFinish: () => setSavingTab(null),
        });
    };

    const renderBoutonModeEdition = (tab, routeName) => {
        if (!editModes[tab]) {
            return (
                <button
                    type="button"
                    onClick={() => activerEdition(tab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-phaos-navy text-xs font-bold transition-colors"
                >
                    <Pencil size={13} />
                    <span>Mode édition</span>
                </button>
            );
        }

        return (
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => annulerEdition(tab)}
                    disabled={savingTab === tab}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                    <X size={13} />
                    <span>Annuler</span>
                </button>
                <button
                    type="button"
                    onClick={() => sauvegarderOnglet(tab, routeName)}
                    disabled={savingTab === tab}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-phaos-navy hover:bg-sky-900 disabled:opacity-50 text-white text-xs font-bold"
                >
                    <Check size={13} />
                    <span>{savingTab === tab ? 'Enregistrement...' : 'Enregistrer'}</span>
                </button>
            </div>
        );
    };

    const contactsUrgence = personnel.contacts_urgence || [];
    const contrats = personnel.historique_contrats || [];
    const postes = personnel.historique_postes || [];

    return (
        <AuthenticatedLayout>
            <Head
                title={`Détail - ${personnel.prenom && personnel.nom ? `${personnel.prenom} ${personnel.nom}` : 'Collaborateur'}`}
            />

            <div className="max-w-5xl mx-auto space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-4">
                    <div>
                        <Link
                            href="/rh/collaborateurs"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#004B87] hover:underline mb-1"
                        >
                            <ArrowLeft size={13} />
                            <span>Retour à la liste des collaborateurs</span>
                        </Link>
                        <h1 className="text-xl font-bold text-phaos-navy">
                            {personnel.prenom && personnel.nom
                                ? `${personnel.prenom} ${personnel.nom}`
                                : 'Fiche Collaborateur'}
                        </h1>
                        <p className="text-xs text-slate-500">
                            Matricule :{' '}
                            <strong className="text-slate-700">{personnel.matricule || 'N/A'}</strong> —{' '}
                            {personnel.poste_actuel?.libelle || 'Collaborateur'}
                        </p>
                    </div>

                    {personnel.id && (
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

                {/* ONGLET 1 : IDENTITÉ */}
                {activeTab === 'identite' && (
                    <div className="phaos-card space-y-6">
                        <div className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                État Civil, Situation Familiale & Pièce d'Identité (CIN)
                            </h2>
                            {renderBoutonModeEdition('identite', 'rh.collaborateurs.update.identite')}
                        </div>

                        {!editModes.identite ? (
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                    {renderField('Nom', personnel.nom)}
                                    {renderField('Prénom(s)', personnel.prenom)}
                                    {renderField(
                                        'Sexe',
                                        personnel.sexe === 'M'
                                            ? 'Masculin'
                                            : personnel.sexe === 'F'
                                              ? 'Féminin'
                                              : '—'
                                    )}
                                    {renderField('Date de naissance', formatDate(personnel.date_naissance))}
                                    {renderField('Lieu de naissance', personnel.lieu_naissance)}
                                    {renderField(
                                        'Situation matrimoniale',
                                        personnel.situation_matrimoniale?.libelle
                                    )}
                                    {renderField(
                                        'Personnes à charge',
                                        personnel.nbr_pers_charge !== null &&
                                            personnel.nbr_pers_charge !== undefined
                                            ? String(personnel.nbr_pers_charge)
                                            : '0'
                                    )}
                                </div>

                                <div className="border-t pt-4">
                                    <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider mb-3">
                                        Pièce d'Identité (CIN)
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                        {renderField('Numéro CIN', personnel.cin || personnel.CIN)}
                                        {renderField('Fait à', personnel.faite_a)}
                                        {renderField('Fait le', formatDate(personnel.faite_le))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-5">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {renderInput('Nom', forms.identite.nom, (v) =>
                                        setForms((p) => ({ ...p, identite: { ...p.identite, nom: v } }))
                                    )}
                                    {renderInput('Prénom(s)', forms.identite.prenom, (v) =>
                                        setForms((p) => ({ ...p, identite: { ...p.identite, prenom: v } }))
                                    )}
                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Sexe
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.identite.sexe}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    identite: { ...p.identite, sexe: e.target.value },
                                                }))
                                            }
                                        >
                                            <option value="">—</option>
                                            <option value="M">Masculin</option>
                                            <option value="F">Féminin</option>
                                        </select>
                                    </div>
                                    {renderInput(
                                        'Date de naissance',
                                        forms.identite.date_naissance,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                identite: { ...p.identite, date_naissance: v },
                                            })),
                                        'date'
                                    )}
                                    {renderInput('Lieu de naissance', forms.identite.lieu_naissance, (v) =>
                                        setForms((p) => ({
                                            ...p,
                                            identite: { ...p.identite, lieu_naissance: v },
                                        }))
                                    )}
                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Situation matrimoniale
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.identite.id_situation_matrimoniale}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    identite: {
                                                        ...p.identite,
                                                        id_situation_matrimoniale: e.target.value,
                                                    },
                                                }))
                                            }
                                        >
                                            <option value="">—</option>
                                            {situationsMatrimoniales.map((sm) => (
                                                <option key={sm.id} value={sm.id}>
                                                    {sm.libelle}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    {renderInput(
                                        'Personnes à charge',
                                        forms.identite.nbr_pers_charge,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                identite: { ...p.identite, nbr_pers_charge: v },
                                            })),
                                        'number'
                                    )}
                                </div>

                                <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {renderInput('Numéro CIN', forms.identite.cin, (v) =>
                                        setForms((p) => ({ ...p, identite: { ...p.identite, cin: v } }))
                                    )}
                                    {renderInput('Fait à', forms.identite.faite_a, (v) =>
                                        setForms((p) => ({
                                            ...p,
                                            identite: { ...p.identite, faite_a: v },
                                        }))
                                    )}
                                    {renderInput(
                                        'Fait le',
                                        forms.identite.faite_le,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                identite: { ...p.identite, faite_le: v },
                                            })),
                                        'date'
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ONGLET 2 : CONTACTS & URGENCE */}
                {activeTab === 'contacts' && (
                    <div className="space-y-6">
                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-3">
                                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Coordonnées Personnelles & Professionnelles
                                </h2>
                                {renderBoutonModeEdition('contacts', 'rh.collaborateurs.update.contacts')}
                            </div>

                            {!editModes.contacts ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                    {renderField('Téléphone personnel', personnel.contact)}
                                    {renderField('Email personnel', personnel.email)}
                                    {renderField('Téléphone professionnel', personnel.contact_pro)}
                                    {renderField('Email professionnel', personnel.email_pro)}
                                    {renderField('Adresse principale', personnel.adresse_principale)}
                                    {renderField('Adresse secondaire', personnel.adresse_secondaire)}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {renderInput('Téléphone personnel', forms.contacts.contact, (v) =>
                                        setForms((p) => ({ ...p, contacts: { ...p.contacts, contact: v } }))
                                    )}
                                    {renderInput(
                                        'Email personnel',
                                        forms.contacts.email,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: { ...p.contacts, email: v },
                                            })),
                                        'email'
                                    )}
                                    {renderInput(
                                        'Téléphone professionnel',
                                        forms.contacts.contact_pro,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: { ...p.contacts, contact_pro: v },
                                            }))
                                    )}
                                    {renderInput(
                                        'Email professionnel',
                                        forms.contacts.email_pro,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: { ...p.contacts, email_pro: v },
                                            })),
                                        'email'
                                    )}
                                    {renderInput(
                                        'Adresse principale',
                                        forms.contacts.adresse_principale,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: { ...p.contacts, adresse_principale: v },
                                            }))
                                    )}
                                    {renderInput(
                                        'Adresse secondaire',
                                        forms.contacts.adresse_secondaire,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: { ...p.contacts, adresse_secondaire: v },
                                            }))
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-2">
                                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Contacts d'Urgence
                                </h2>
                                {editModes.contacts && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForms((p) => ({
                                                ...p,
                                                contacts: {
                                                    ...p.contacts,
                                                    contacts_urgence: [
                                                        ...p.contacts.contacts_urgence,
                                                        { id: null, nom: '', relation: '', contact: '' },
                                                    ],
                                                },
                                            }))
                                        }
                                        className="text-xs font-bold text-[#004B87] hover:underline"
                                    >
                                        + Ajouter un contact
                                    </button>
                                )}
                            </div>

                            {forms.contacts.contacts_urgence.length === 0 ? (
                                <p className="text-xs text-slate-500">Aucun contact d'urgence enregistré.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                                <th className="py-2 pr-3">Nom complet</th>
                                                <th className="py-2 pr-3">Lien / Relation</th>
                                                <th className="py-2 pr-3">Téléphone</th>
                                                {editModes.contacts && <th className="py-2 text-right">Action</th>}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {forms.contacts.contacts_urgence.map((cu, idx) => (
                                                <tr key={cu.id ?? `new-cu-${idx}`}>
                                                    <td className="py-2.5 pr-3 font-medium text-slate-700">
                                                        {editModes.contacts ? (
                                                            <input
                                                                type="text"
                                                                className="phaos-input text-xs py-1"
                                                                placeholder="Nom complet"
                                                                value={cu.nom}
                                                                onChange={(e) => {
                                                                    const next = [...forms.contacts.contacts_urgence];
                                                                    next[idx] = { ...next[idx], nom: e.target.value };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        contacts: { ...p.contacts, contacts_urgence: next },
                                                                    }));
                                                                }}
                                                            />
                                                        ) : (
                                                            cu.nom || '—'
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-slate-600">
                                                        {editModes.contacts ? (
                                                            <input
                                                                type="text"
                                                                className="phaos-input text-xs py-1"
                                                                placeholder="Relation"
                                                                value={cu.relation}
                                                                onChange={(e) => {
                                                                    const next = [...forms.contacts.contacts_urgence];
                                                                    next[idx] = { ...next[idx], relation: e.target.value };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        contacts: { ...p.contacts, contacts_urgence: next },
                                                                    }));
                                                                }}
                                                            />
                                                        ) : (
                                                            cu.relation || '—'
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 pr-3 font-medium text-slate-700">
                                                        {editModes.contacts ? (
                                                            <input
                                                                type="text"
                                                                className="phaos-input text-xs py-1"
                                                                placeholder="Téléphone"
                                                                value={cu.contact}
                                                                onChange={(e) => {
                                                                    const next = [...forms.contacts.contacts_urgence];
                                                                    next[idx] = { ...next[idx], contact: e.target.value };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        contacts: { ...p.contacts, contacts_urgence: next },
                                                                    }));
                                                                }}
                                                            />
                                                        ) : (
                                                            cu.contact || '—'
                                                        )}
                                                    </td>
                                                    {editModes.contacts && (
                                                        <td className="py-2.5 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const next = forms.contacts.contacts_urgence.filter((_, i) => i !== idx);
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        contacts: { ...p.contacts, contacts_urgence: next },
                                                                    }));
                                                                }}
                                                                className="text-xs font-bold text-red-600 hover:underline"
                                                            >
                                                                Supprimer
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ONGLET 3 : CARRIÈRE & CONTRATS */}
                {activeTab === 'carriere' && (
                    <div className="space-y-6">
                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-3">
                                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Affectation Actuelle
                                </h2>
                                {renderBoutonModeEdition('carriere', 'rh.collaborateurs.update.carriere')}
                            </div>

                            {!editModes.carriere ? (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                    {renderField('Matricule', personnel.matricule)}
                                    {renderField('Poste actuel', personnel.poste_actuel?.libelle)}
                                    {renderField('Département', personnel.departement?.libelle)}
                                    {renderField(
                                        'Supérieur hiérarchique',
                                        personnel.chef_hierarchique
                                            ? `${personnel.chef_hierarchique.prenom} ${personnel.chef_hierarchique.nom}`
                                            : '—'
                                    )}
                                    {renderField("Date d'entrée", formatDate(personnel.date_entree))}
                                    <div>
                                        <span className="block text-slate-400 text-xs">Statut</span>
                                        <span
                                            className={`inline-block mt-0.5 text-xs font-bold px-2 py-0.5 rounded-full capitalize ${
                                                personnel.statut === 'actif'
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : 'bg-amber-50 text-amber-700'
                                            }`}
                                        >
                                            {personnel.statut || '—'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {renderInput('Matricule', forms.carriere.matricule, (v) =>
                                        setForms((p) => ({
                                            ...p,
                                            carriere: { ...p.carriere, matricule: v },
                                        }))
                                    )}

                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Poste actuel
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.carriere.id_poste_actuel}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    carriere: { ...p.carriere, id_poste_actuel: e.target.value },
                                                }))
                                            }
                                        >
                                            <option value="">—</option>
                                            {postesDisponibles.map((post) => (
                                                <option key={post.id} value={post.id}>
                                                    {post.libelle}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Département
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.carriere.id_departement}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    carriere: { ...p.carriere, id_departement: e.target.value },
                                                }))
                                            }
                                        >
                                            <option value="">—</option>
                                            {departementsDisponibles.map((dep) => (
                                                <option key={dep.id} value={dep.id}>
                                                    {dep.libelle}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Supérieur hiérarchique
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.carriere.id_chef_hierarchique}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    carriere: {
                                                        ...p.carriere,
                                                        id_chef_hierarchique: e.target.value,
                                                    },
                                                }))
                                            }
                                        >
                                            <option value="">—</option>
                                            {managersDisponibles.map((m) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.prenom} {m.nom}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {renderInput(
                                        "Date d'entrée",
                                        forms.carriere.date_entree,
                                        (v) =>
                                            setForms((p) => ({
                                                ...p,
                                                carriere: { ...p.carriere, date_entree: v },
                                            })),
                                        'date'
                                    )}

                                    <div>
                                        <label className="block text-slate-500 text-xs font-semibold mb-1">
                                            Statut
                                        </label>
                                        <select
                                            className="phaos-input text-sm"
                                            value={forms.carriere.statut}
                                            onChange={(e) =>
                                                setForms((p) => ({
                                                    ...p,
                                                    carriere: { ...p.carriere, statut: e.target.value },
                                                }))
                                            }
                                        >
                                            <option value="actif">actif</option>
                                            <option value="inactif">inactif</option>
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Historique des Contrats — Lecture seule stricte */}
                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-2">
                                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Historique des Contrats
                                </h2>
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                                    <Lock size={12} />
                                    <span>Lecture seule</span>
                                </span>
                            </div>
                            {contrats.length === 0 ? (
                                <p className="text-xs text-slate-500">Aucun contrat enregistré.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                                <th className="py-2 pr-4">Type de contrat</th>
                                                <th className="py-2 pr-4">Durée (mois)</th>
                                                <th className="py-2 pr-4">Date début</th>
                                                <th className="py-2">Date fin</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {contrats.map((c) => (
                                                <tr key={c.id}>
                                                    <td className="py-2.5 pr-4 font-medium text-slate-700">
                                                        {c.type_contrat?.libelle || '—'}
                                                    </td>
                                                    <td className="py-2.5 pr-4 text-slate-600">
                                                        {c.duree_contrat ? `${c.duree_contrat} mois` : 'Indéterminée'}
                                                    </td>
                                                    <td className="py-2.5 pr-4 text-slate-600">
                                                        {formatDate(c.date_debut)}
                                                    </td>
                                                    <td className="py-2.5 text-slate-600">
                                                        {c.date_fin ? formatDate(c.date_fin) : 'En cours'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Historique des Postes — Lecture seule stricte */}
                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-2">
                                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Historique des Postes
                                </h2>
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                                    <Lock size={12} />
                                    <span>Lecture seule</span>
                                </span>
                            </div>
                            {postes.length === 0 ? (
                                <p className="text-xs text-slate-500">Aucun historique de poste enregistré.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                                <th className="py-2 pr-4">Poste occupé</th>
                                                <th className="py-2 pr-4">Date début</th>
                                                <th className="py-2">Date fin</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {postes.map((p) => (
                                                <tr key={p.id}>
                                                    <td className="py-2.5 pr-4 font-medium text-slate-700">
                                                        {p.poste?.libelle || '—'}
                                                    </td>
                                                    <td className="py-2.5 pr-4 text-slate-600">
                                                        {formatDate(p.date_debut)}
                                                    </td>
                                                    <td className="py-2.5 text-slate-600">
                                                        {p.date_fin ? formatDate(p.date_fin) : 'Actuel'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ONGLET 4 : DIPLÔMES, COMPÉTENCES & LANGUES */}
                {activeTab === 'qualifications' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between phaos-card py-3 px-4">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                Formation, Diplômes, Compétences & Langues
                            </h2>
                            {renderBoutonModeEdition(
                                'qualifications',
                                'rh.collaborateurs.update.qualifications'
                            )}
                        </div>

                        {/* Formation & Diplômes */}
                        <div className="phaos-card space-y-4">
                            <div className="flex items-center justify-between border-b pb-2">
                                <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                    Formation & Diplômes
                                </h3>
                                {editModes.qualifications && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForms((p) => ({
                                                ...p,
                                                qualifications: {
                                                    ...p.qualifications,
                                                    diplomes: [
                                                        ...p.qualifications.diplomes,
                                                        {
                                                            id: null,
                                                            id_diplome: referentiels.diplomes?.[0]?.id ?? '',
                                                            libelle: referentiels.diplomes?.[0]?.libelle ?? '',
                                                            id_filiere: referentiels.filieres?.[0]?.id ?? '',
                                                            filiere: referentiels.filieres?.[0]?.libelle ?? '',
                                                            etablissement: '',
                                                            annee: '',
                                                        },
                                                    ],
                                                },
                                            }))
                                        }
                                        className="text-xs font-bold text-[#004B87] hover:underline"
                                    >
                                        + Ajouter un diplôme
                                    </button>
                                )}
                            </div>

                            {forms.qualifications.diplomes.length === 0 ? (
                                <p className="text-xs text-slate-500">Aucun diplôme enregistré.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                                <th className="py-2 pr-3">Diplôme</th>
                                                <th className="py-2 pr-3">Filière</th>
                                                <th className="py-2 pr-3">Établissement</th>
                                                <th className="py-2 pr-3">Année</th>
                                                {editModes.qualifications && <th className="py-2 text-right">Action</th>}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {forms.qualifications.diplomes.map((d, idx) => (
                                                <tr key={d.id ?? `new-dip-${idx}`}>
                                                    <td className="py-2.5 pr-3 font-medium text-slate-700">
                                                        {editModes.qualifications && referentiels.diplomes?.length > 0 ? (
                                                            <select
                                                                className="phaos-input text-xs py-1"
                                                                value={d.id_diplome}
                                                                onChange={(e) => {
                                                                    const found = referentiels.diplomes.find(
                                                                        (x) => String(x.id) === String(e.target.value)
                                                                    );
                                                                    const next = [...forms.qualifications.diplomes];
                                                                    next[idx] = {
                                                                        ...next[idx],
                                                                        id_diplome: e.target.value,
                                                                        libelle: found?.libelle ?? next[idx].libelle,
                                                                    };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, diplomes: next },
                                                                    }));
                                                                }}
                                                            >
                                                                {referentiels.diplomes.map((x) => (
                                                                    <option key={x.id} value={x.id}>
                                                                        {x.libelle}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            d.libelle
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-slate-600">
                                                        {editModes.qualifications && referentiels.filieres?.length > 0 ? (
                                                            <select
                                                                className="phaos-input text-xs py-1"
                                                                value={d.id_filiere}
                                                                onChange={(e) => {
                                                                    const found = referentiels.filieres.find(
                                                                        (x) => String(x.id) === String(e.target.value)
                                                                    );
                                                                    const next = [...forms.qualifications.diplomes];
                                                                    next[idx] = {
                                                                        ...next[idx],
                                                                        id_filiere: e.target.value,
                                                                        filiere: found?.libelle ?? next[idx].filiere,
                                                                    };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, diplomes: next },
                                                                    }));
                                                                }}
                                                            >
                                                                {referentiels.filieres.map((x) => (
                                                                    <option key={x.id} value={x.id}>
                                                                        {x.libelle}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            d.filiere
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-slate-600">
                                                        {editModes.qualifications ? (
                                                            <input
                                                                type="text"
                                                                className="phaos-input text-xs py-1"
                                                                value={d.etablissement}
                                                                onChange={(e) => {
                                                                    const next = [...forms.qualifications.diplomes];
                                                                    next[idx] = { ...next[idx], etablissement: e.target.value };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, diplomes: next },
                                                                    }));
                                                                }}
                                                            />
                                                        ) : (
                                                            d.etablissement || '—'
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 pr-3 font-medium text-slate-700">
                                                        {editModes.qualifications ? (
                                                            <input
                                                                type="text"
                                                                className="phaos-input text-xs py-1 w-24"
                                                                value={d.annee}
                                                                onChange={(e) => {
                                                                    const next = [...forms.qualifications.diplomes];
                                                                    next[idx] = { ...next[idx], annee: e.target.value };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, diplomes: next },
                                                                    }));
                                                                }}
                                                            />
                                                        ) : (
                                                            d.annee || '—'
                                                        )}
                                                    </td>
                                                    {editModes.qualifications && (
                                                        <td className="py-2.5 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const next = forms.qualifications.diplomes.filter((_, i) => i !== idx);
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, diplomes: next },
                                                                    }));
                                                                }}
                                                                className="text-xs font-bold text-red-600 hover:underline"
                                                            >
                                                                Supprimer
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Compétences */}
                            <div className="phaos-card space-y-4">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                        Compétences
                                    </h3>
                                    {editModes.qualifications && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setForms((p) => ({
                                                    ...p,
                                                    qualifications: {
                                                        ...p.qualifications,
                                                        competences: [
                                                            ...p.qualifications.competences,
                                                            {
                                                                id: null,
                                                                id_competence: referentiels.competences?.[0]?.id ?? '',
                                                                libelle: referentiels.competences?.[0]?.descri ?? '',
                                                                niveau: 3,
                                                            },
                                                        ],
                                                    },
                                                }))
                                            }
                                            className="text-xs font-bold text-[#004B87] hover:underline"
                                        >
                                            + Ajouter
                                        </button>
                                    )}
                                </div>

                                {forms.qualifications.competences.length === 0 ? (
                                    <p className="text-xs text-slate-500">Aucune compétence enregistrée.</p>
                                ) : (
                                    <ul className="divide-y divide-slate-100 text-sm">
                                        {forms.qualifications.competences.map((comp, idx) => (
                                            <li
                                                key={comp.id ?? `new-comp-${idx}`}
                                                className="py-2.5 flex items-center justify-between gap-2"
                                            >
                                                {editModes.qualifications && referentiels.competences?.length > 0 ? (
                                                    <select
                                                        className="phaos-input text-xs py-1 flex-1"
                                                        value={comp.id_competence}
                                                        onChange={(e) => {
                                                            const found = referentiels.competences.find(
                                                                (x) => String(x.id) === String(e.target.value)
                                                            );
                                                            const next = [...forms.qualifications.competences];
                                                            next[idx] = {
                                                                ...next[idx],
                                                                id_competence: e.target.value,
                                                                libelle: found?.descri ?? next[idx].libelle,
                                                            };
                                                            setForms((p) => ({
                                                                ...p,
                                                                qualifications: { ...p.qualifications, competences: next },
                                                            }));
                                                        }}
                                                    >
                                                        {referentiels.competences.map((x) => (
                                                            <option key={x.id} value={x.id}>
                                                                {x.descri}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <span className="font-medium text-slate-700">{comp.libelle}</span>
                                                )}

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {editModes.qualifications ? (
                                                        <>
                                                            <select
                                                                className="phaos-input text-xs py-1 w-24"
                                                                value={comp.niveau}
                                                                onChange={(e) => {
                                                                    const next = [...forms.qualifications.competences];
                                                                    next[idx] = { ...next[idx], niveau: Number(e.target.value) };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, competences: next },
                                                                    }));
                                                                }}
                                                            >
                                                                {[1, 2, 3, 4, 5].map((n) => (
                                                                    <option key={n} value={n}>
                                                                        Niv. {n}/5
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const next = forms.qualifications.competences.filter((_, i) => i !== idx);
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, competences: next },
                                                                    }));
                                                                }}
                                                                className="text-xs font-bold text-red-600 hover:underline"
                                                            >
                                                                Suppr.
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-phaos-navy">
                                                            Niveau {comp.niveau}/5
                                                        </span>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* Langues */}
                            <div className="phaos-card space-y-4">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                        Langues
                                    </h3>
                                    {editModes.qualifications && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setForms((p) => ({
                                                    ...p,
                                                    qualifications: {
                                                        ...p.qualifications,
                                                        langues: [
                                                            ...p.qualifications.langues,
                                                            {
                                                                id: null,
                                                                id_langue: referentiels.langues?.[0]?.id ?? '',
                                                                libelle: referentiels.langues?.[0]?.libelle ?? '',
                                                                niveau: 3,
                                                            },
                                                        ],
                                                    },
                                                }))
                                            }
                                            className="text-xs font-bold text-[#004B87] hover:underline"
                                        >
                                            + Ajouter
                                        </button>
                                    )}
                                </div>

                                {forms.qualifications.langues.length === 0 ? (
                                    <p className="text-xs text-slate-500">Aucune langue enregistrée.</p>
                                ) : (
                                    <ul className="divide-y divide-slate-100 text-sm">
                                        {forms.qualifications.langues.map((lang, idx) => (
                                            <li
                                                key={lang.id ?? `new-lang-${idx}`}
                                                className="py-2.5 flex items-center justify-between gap-2"
                                            >
                                                {editModes.qualifications && referentiels.langues?.length > 0 ? (
                                                    <select
                                                        className="phaos-input text-xs py-1 flex-1"
                                                        value={lang.id_langue}
                                                        onChange={(e) => {
                                                            const found = referentiels.langues.find(
                                                                (x) => String(x.id) === String(e.target.value)
                                                            );
                                                            const next = [...forms.qualifications.langues];
                                                            next[idx] = {
                                                                ...next[idx],
                                                                id_langue: e.target.value,
                                                                libelle: found?.libelle ?? next[idx].libelle,
                                                            };
                                                            setForms((p) => ({
                                                                ...p,
                                                                qualifications: { ...p.qualifications, langues: next },
                                                            }));
                                                        }}
                                                    >
                                                        {referentiels.langues.map((x) => (
                                                            <option key={x.id} value={x.id}>
                                                                {x.libelle}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <span className="font-medium text-slate-700">{lang.libelle}</span>
                                                )}

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {editModes.qualifications ? (
                                                        <>
                                                            <select
                                                                className="phaos-input text-xs py-1 w-24"
                                                                value={lang.niveau}
                                                                onChange={(e) => {
                                                                    const next = [...forms.qualifications.langues];
                                                                    next[idx] = { ...next[idx], niveau: Number(e.target.value) };
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, langues: next },
                                                                    }));
                                                                }}
                                                            >
                                                                {[1, 2, 3, 4, 5].map((n) => (
                                                                    <option key={n} value={n}>
                                                                        Niv. {n}/5
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const next = forms.qualifications.langues.filter((_, i) => i !== idx);
                                                                    setForms((p) => ({
                                                                        ...p,
                                                                        qualifications: { ...p.qualifications, langues: next },
                                                                    }));
                                                                }}
                                                                className="text-xs font-bold text-red-600 hover:underline"
                                                            >
                                                                Suppr.
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-phaos-navy">
                                                            Niveau {lang.niveau}/5
                                                        </span>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}