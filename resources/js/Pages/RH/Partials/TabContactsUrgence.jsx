import React, { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { BoutonModeEdition, EditableInput, ReadOnlyField } from './DetailFormHelpers';

export default function TabContactsUrgence({ personnel, peutEditer = false }) {
    const [isEditing, setIsEditing] = useState(false);

    const buildInitialData = (p) => {
        const listeContacts = p?.contacts_urgence ?? p?.contactsUrgence ?? [];

        return {
            contact: p?.contact ?? '',
            email: p?.email ?? '',
            contact_pro: p?.contact_pro ?? '',
            email_pro: p?.email_pro ?? '',
            adresse_principale: p?.adresse_principale ?? '',
            adresse_secondaire: p?.adresse_secondaire ?? '',
            contacts_urgence: Array.isArray(listeContacts)
                ? listeContacts.map((cu) => ({
                    id: cu.id ?? null,
                    nom: cu.nom ?? '',
                    relation: cu.relation ?? '',
                    contact: cu.contact ?? '',
                }))
                : [],
        };
    };

    const { data, setData, put, processing } = useForm(buildInitialData(personnel));

    useEffect(() => {
        setData(buildInitialData(personnel));
    }, [personnel]);

    const handleSave = () => {
        if (!peutEditer) return;
        put(route('rh.collaborateurs.update.contacts', personnel.id), {
            preserveScroll: true,
            onSuccess: () => setIsEditing(false),
        });
    };

    const handleCancel = () => {
        if (!peutEditer) return;
        setData(buildInitialData(personnel));
        setIsEditing(false);
    };

    const ajouterContactUrgence = () => {
        setData('contacts_urgence', [
            ...data.contacts_urgence,
            { id: null, nom: '', relation: '', contact: '' },
        ]);
    };

    const modifierContactUrgence = (index, champ, valeur) => {
        const next = [...data.contacts_urgence];
        next[index] = { ...next[index], [champ]: valeur };
        setData('contacts_urgence', next);
    };

    const supprimerContactUrgence = (index) => {
        setData(
            'contacts_urgence',
            data.contacts_urgence.filter((_, i) => i !== index)
        );
    };

    return (
        <div className="space-y-6">
            {/* Coordonnées */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Coordonnées Personnelles & Professionnelles
                    </h2>
                    <BoutonModeEdition
                        isEditing={isEditing}
                        isSaving={processing}
                        onEdit={() => setIsEditing(true)}
                        onCancel={handleCancel}
                        onSave={handleSave}
                        peutEditer={peutEditer}
                    />
                </div>

                {!isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <ReadOnlyField label="Téléphone personnel" value={personnel.contact} />
                        <ReadOnlyField label="Email personnel" value={personnel.email} />
                        <ReadOnlyField label="Téléphone professionnel" value={personnel.contact_pro} />
                        <ReadOnlyField label="Email professionnel" value={personnel.email_pro} />
                        <ReadOnlyField label="Adresse principale" value={personnel.adresse_principale} />
                        <ReadOnlyField label="Adresse secondaire" value={personnel.adresse_secondaire} />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <EditableInput
                            label="Téléphone personnel"
                            value={data.contact}
                            onChange={(v) => setData('contact', v)}
                        />
                        <EditableInput
                            label="Email personnel"
                            type="email"
                            value={data.email}
                            onChange={(v) => setData('email', v)}
                        />
                        <EditableInput
                            label="Téléphone professionnel"
                            value={data.contact_pro}
                            onChange={(v) => setData('contact_pro', v)}
                        />
                        <EditableInput
                            label="Email professionnel"
                            type="email"
                            value={data.email_pro}
                            onChange={(v) => setData('email_pro', v)}
                        />
                        <EditableInput
                            label="Adresse principale"
                            value={data.adresse_principale}
                            onChange={(v) => setData('adresse_principale', v)}
                        />
                        <EditableInput
                            label="Adresse secondaire"
                            value={data.adresse_secondaire}
                            onChange={(v) => setData('adresse_secondaire', v)}
                        />
                    </div>
                )}
            </div>

            {/* Contacts d'urgence (CRUD en mode édition) */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Contacts d'Urgence
                    </h2>
                    {isEditing && peutEditer && (
                        <button
                            type="button"
                            onClick={ajouterContactUrgence}
                            className="text-xs font-bold text-orange-600 hover:underline"
                        >
                            + Ajouter un contact
                        </button>
                    )}
                </div>

                {data.contacts_urgence.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun contact d'urgence enregistré.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                                    <th className="py-2 pr-3">Nom complet</th>
                                    <th className="py-2 pr-3">Lien / Relation</th>
                                    <th className="py-2 pr-3">Téléphone</th>
                                    {isEditing && <th className="py-2 text-right">Action</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {data.contacts_urgence.map((cu, idx) => (
                                    <tr key={cu.id ?? `new-cu-${idx}`}>
                                        <td className="py-2.5 pr-3 font-medium text-slate-700">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs py-1"
                                                    placeholder="Nom complet"
                                                    value={cu.nom}
                                                    onChange={(e) =>
                                                        modifierContactUrgence(idx, 'nom', e.target.value)
                                                    }
                                                />
                                            ) : (
                                                cu.nom || '—'
                                            )}
                                        </td>
                                        <td className="py-2.5 pr-3 text-slate-600">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs py-1"
                                                    placeholder="Relation"
                                                    value={cu.relation}
                                                    onChange={(e) =>
                                                        modifierContactUrgence(idx, 'relation', e.target.value)
                                                    }
                                                />
                                            ) : (
                                                cu.relation || '—'
                                            )}
                                        </td>
                                        <td className="py-2.5 pr-3 font-medium text-slate-700">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs py-1"
                                                    placeholder="Téléphone"
                                                    value={cu.contact}
                                                    onChange={(e) =>
                                                        modifierContactUrgence(idx, 'contact', e.target.value)
                                                    }
                                                />
                                            ) : (
                                                cu.contact || '—'
                                            )}
                                        </td>
                                        {isEditing && peutEditer && (
                                            <td className="py-2.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => supprimerContactUrgence(idx)}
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
    );
}