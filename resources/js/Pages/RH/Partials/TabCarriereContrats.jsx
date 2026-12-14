import React, { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { BoutonModeEdition, EditableInput, formatDateFr, ReadOnlyField } from './DetailFormHelpers';

export default function TabCarriereContrats({
    personnel,
    postesDisponibles = [],
    departementsDisponibles = [],
    managersDisponibles = [],
    peutEditer = false
}) {
    const [isEditing, setIsEditing] = useState(false);

    const buildInitialData = (p) => ({
        matricule: p.matricule ?? '',
        id_poste_actuel: p.id_poste_actuel ?? p.poste_actuel?.id ?? '',
        id_departement: p.id_departement ?? p.departement?.id ?? '',
        id_chef_hierarchique: p.id_chef_hierarchique ?? p.chef_hierarchique?.id ?? '',
        date_entree: p.date_entree ? String(p.date_entree).slice(0, 10) : '',
        statut: p.statut ?? 'actif',
    });

    const { data, setData, put, processing } = useForm(buildInitialData(personnel));

    useEffect(() => {
        setData(buildInitialData(personnel));
    }, [personnel]);

    const handleSave = () => {
        if (!peutEditer) return;
        put(route('rh.collaborateurs.update.carriere', personnel.id), {
            preserveScroll: true,
            onSuccess: () => setIsEditing(false),
        });
    };

    const handleCancel = () => {
        if (!peutEditer) return;
        setData(buildInitialData(personnel));
        setIsEditing(false);
    };

    const contrats = personnel.historique_contrats || [];
    const postes = personnel.historique_postes || [];

    return (
        <div className="space-y-6">
            {/* Affectation actuelle */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Affectation Actuelle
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
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <ReadOnlyField label="Matricule" value={personnel.matricule} />
                        <ReadOnlyField label="Poste actuel" value={personnel.poste_actuel?.libelle} />
                        <ReadOnlyField label="Département" value={personnel.departement?.libelle} />
                        <ReadOnlyField
                            label="Supérieur hiérarchique"
                            value={
                                personnel.chef_hierarchique
                                    ? `${personnel.chef_hierarchique.prenom} ${personnel.chef_hierarchique.nom}`
                                    : '—'
                            }
                        />
                        <ReadOnlyField label="Date d'entrée" value={formatDateFr(personnel.date_entree)} />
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
                        <EditableInput
                            label="Matricule"
                            value={data.matricule}
                            onChange={(v) => setData('matricule', v)}
                        />
                        <div>
                            <label className="block text-slate-500 text-xs font-semibold mb-1">Poste actuel</label>
                            <select
                                className="phaos-input text-sm"
                                value={data.id_poste_actuel}
                                onChange={(e) => setData('id_poste_actuel', e.target.value)}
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
                            <label className="block text-slate-500 text-xs font-semibold mb-1">Département</label>
                            <select
                                className="phaos-input text-sm"
                                value={data.id_departement}
                                onChange={(e) => setData('id_departement', e.target.value)}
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
                                value={data.id_chef_hierarchique}
                                onChange={(e) => setData('id_chef_hierarchique', e.target.value)}
                            >
                                <option value="">—</option>
                                {managersDisponibles.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.prenom} {m.nom}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <EditableInput
                            label="Date d'entrée"
                            type="date"
                            value={data.date_entree}
                            onChange={(v) => setData('date_entree', v)}
                        />
                        <div>
                            <label className="block text-slate-500 text-xs font-semibold mb-1">Statut</label>
                            <select
                                className="phaos-input text-sm"
                                value={data.statut}
                                onChange={(e) => setData('statut', e.target.value)}
                            >
                                <option value="actif">actif</option>
                                <option value="inactif">inactif</option>
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {/* Historique des Contrats (lecture seule) */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Historique des Contrats
                    </h2>
                    {/* <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                        <Lock size={12} />
                        <span>Lecture seule</span>
                    </span> */}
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
                                        <td className="py-2.5 pr-4 text-slate-600">{formatDateFr(c.date_debut)}</td>
                                        <td className="py-2.5 text-slate-600">
                                            {c.date_fin ? formatDateFr(c.date_fin) : 'En cours'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Historique des Postes (lecture seule) */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                    <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Historique des Postes
                    </h2>
                    {/* <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                        <Lock size={12} />
                        <span>Lecture seule</span>
                    </span> */}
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
                                        <td className="py-2.5 pr-4 text-slate-600">{formatDateFr(p.date_debut)}</td>
                                        <td className="py-2.5 text-slate-600">
                                            {p.date_fin ? formatDateFr(p.date_fin) : 'Actuel'}
                                        </td>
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