import React, { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { BoutonModeEdition, EditableInput, formatDateFr, ReadOnlyField } from './DetailFormHelpers';

export default function TabIdentite({ personnel, situationsMatrimoniales = [], peutEditer = false }) {
    const [isEditing, setIsEditing] = useState(false);

    const buildInitialData = (p) => ({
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
    });

    const { data, setData, put, processing, reset } = useForm(buildInitialData(personnel));

    useEffect(() => {
        setData(buildInitialData(personnel));
    }, [personnel]);

    const handleSave = () => {
        if (!peutEditer) return;
        put(route('rh.collaborateurs.update.identite', personnel.id), {
            preserveScroll: true,
            onSuccess: () => setIsEditing(false),
        });
    };

    const handleCancel = () => {
        if (!peutEditer) return;
        reset();
        setData(buildInitialData(personnel));
        setIsEditing(false);
    };

    return (
        <div className="phaos-card space-y-6">
            <div className="flex items-center justify-between border-b pb-3">
                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                    État Civil, Situation Familiale & Pièce d'Identité (CIN)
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
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <ReadOnlyField label="Nom" value={personnel.nom} />
                        <ReadOnlyField label="Prénom(s)" value={personnel.prenom} />
                        <ReadOnlyField
                            label="Sexe"
                            value={
                                personnel.sexe === 'M'
                                    ? 'Masculin'
                                    : personnel.sexe === 'F'
                                      ? 'Féminin'
                                      : '—'
                            }
                        />
                        <ReadOnlyField label="Date de naissance" value={formatDateFr(personnel.date_naissance)} />
                        <ReadOnlyField label="Lieu de naissance" value={personnel.lieu_naissance} />
                        <ReadOnlyField
                            label="Situation matrimoniale"
                            value={personnel.situation_matrimoniale?.libelle}
                        />
                        <ReadOnlyField
                            label="Personnes à charge"
                            value={
                                personnel.nbr_pers_charge !== null && personnel.nbr_pers_charge !== undefined
                                    ? String(personnel.nbr_pers_charge)
                                    : '0'
                            }
                        />
                    </div>

                    <div className="border-t pt-4">
                        <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider mb-3">
                            Pièce d'Identité (CIN)
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                            <ReadOnlyField label="Numéro CIN" value={personnel.cin || personnel.CIN} />
                            <ReadOnlyField label="Fait à" value={personnel.faite_a} />
                            <ReadOnlyField label="Fait le" value={formatDateFr(personnel.faite_le)} />
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <EditableInput label="Nom" value={data.nom} onChange={(v) => setData('nom', v)} />
                        <EditableInput label="Prénom(s)" value={data.prenom} onChange={(v) => setData('prenom', v)} />
                        <div>
                            <label className="block text-slate-500 text-xs font-semibold mb-1">Sexe</label>
                            <select
                                className="phaos-input text-sm"
                                value={data.sexe}
                                onChange={(e) => setData('sexe', e.target.value)}
                            >
                                <option value="">—</option>
                                <option value="M">Masculin</option>
                                <option value="F">Féminin</option>
                            </select>
                        </div>
                        <EditableInput
                            label="Date de naissance"
                            type="date"
                            value={data.date_naissance}
                            onChange={(v) => setData('date_naissance', v)}
                        />
                        <EditableInput
                            label="Lieu de naissance"
                            value={data.lieu_naissance}
                            onChange={(v) => setData('lieu_naissance', v)}
                        />
                        <div>
                            <label className="block text-slate-500 text-xs font-semibold mb-1">
                                Situation matrimoniale
                            </label>
                            <select
                                className="phaos-input text-sm"
                                value={data.id_situation_matrimoniale}
                                onChange={(e) => setData('id_situation_matrimoniale', e.target.value)}
                            >
                                <option value="">—</option>
                                {situationsMatrimoniales.map((sm) => (
                                    <option key={sm.id} value={sm.id}>
                                        {sm.libelle}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <EditableInput
                            label="Personnes à charge"
                            type="number"
                            value={data.nbr_pers_charge}
                            onChange={(v) => setData('nbr_pers_charge', v)}
                        />
                    </div>

                    <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <EditableInput label="Numéro CIN" value={data.cin} onChange={(v) => setData('cin', v)} />
                        <EditableInput label="Fait à" value={data.faite_a} onChange={(v) => setData('faite_a', v)} />
                        <EditableInput
                            label="Fait le"
                            type="date"
                            value={data.faite_le}
                            onChange={(v) => setData('faite_le', v)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
