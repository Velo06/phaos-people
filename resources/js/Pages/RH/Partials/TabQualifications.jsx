import React, { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { BoutonModeEdition } from './DetailFormHelpers';

export default function TabQualifications({ personnel, referentiels = {}, peutEditer = false, }) {
    const [isEditing, setIsEditing] = useState(false);

    const buildInitialData = (p) => ({
        diplomes: (p.diplomes || []).map((d) => ({
            id: d.id,
            id_diplome: d.id_diplome ?? d.diplome?.id ?? '',
            libelle: d.diplome?.libelle || '—',
            id_filiere: d.id_filiere ?? d.filiere?.id ?? '',
            filiere: d.filiere?.libelle || '—',
            etablissement: d.etablissement ?? '',
            annee: d.annee !== null && d.annee !== undefined ? String(d.annee) : '',
        })),
        competences: (p.competences || []).map((comp) => ({
            id: comp.id,
            id_competence: comp.id_competence ?? comp.competence?.id ?? '',
            libelle: comp.competence?.descri || '—',
            niveau: comp.niveau !== null && comp.niveau !== undefined ? Number(comp.niveau) : 1,
        })),
        langues: (p.langues || []).map((lang) => ({
            id: lang.id,
            id_langue: lang.id_langue ?? lang.langue?.id ?? '',
            libelle: lang.langue?.libelle || '—',
            niveau: lang.niveau !== null && lang.niveau !== undefined ? Number(lang.niveau) : 1,
        })),
    });

    const { data, setData, put, processing } = useForm(buildInitialData(personnel));

    useEffect(() => {
        setData(buildInitialData(personnel));
    }, [personnel]);

    const handleSave = () => {
        if (!peutEditer) return;
        put(route('rh.collaborateurs.update.qualifications', personnel.id), {
            preserveScroll: true,
            onSuccess: () => setIsEditing(false),
        });
    };

    const handleCancel = () => {
        if (!peutEditer) return;
        setData(buildInitialData(personnel));
        setIsEditing(false);
    };

    const updateListItem = (listName, index, patch) => {
        if (!peutEditer) return;
        const next = [...data[listName]];
        next[index] = { ...next[index], ...patch };
        setData(listName, next);
    };

    const removeListItem = (listName, index) => {
        if (!peutEditer) return;
        setData(
            listName,
            data[listName].filter((_, i) => i !== index)
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between phaos-card py-3 px-4">
                <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                    Formation, Diplômes, Compétences & Langues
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

            {/* Diplômes */}
            <div className="phaos-card space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                    <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                        Formation & Diplômes
                    </h3>
                    {isEditing && peutEditer && (
                        <button
                            type="button"
                            onClick={() =>
                                setData('diplomes', [
                                    ...data.diplomes,
                                    {
                                        id: null,
                                        id_diplome: referentiels.diplomes?.[0]?.id ?? '',
                                        libelle: referentiels.diplomes?.[0]?.libelle ?? '',
                                        id_filiere: referentiels.filieres?.[0]?.id ?? '',
                                        filiere: referentiels.filieres?.[0]?.libelle ?? '',
                                        etablissement: '',
                                        annee: '',
                                    },
                                ])
                            }
                            className="text-xs font-bold text-orange-600 hover:underline"
                        >
                            + Ajouter un diplôme
                        </button>
                    )}
                </div>

                {data.diplomes.length === 0 ? (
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
                                    {isEditing && <th className="py-2 text-right">Action</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {data.diplomes.map((d, idx) => (
                                    <tr key={d.id ?? `new-dip-${idx}`}>
                                        <td className="py-2.5 pr-3 font-medium text-slate-700">
                                            {isEditing && referentiels.diplomes?.length > 0 ? (
                                                <select
                                                    className="phaos-input text-xs py-1"
                                                    value={d.id_diplome}
                                                    onChange={(e) => {
                                                        const found = referentiels.diplomes.find(
                                                            (x) => String(x.id) === String(e.target.value)
                                                        );
                                                        updateListItem('diplomes', idx, {
                                                            id_diplome: e.target.value,
                                                            libelle: found?.libelle ?? d.libelle,
                                                        });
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
                                            {isEditing && referentiels.filieres?.length > 0 ? (
                                                <select
                                                    className="phaos-input text-xs py-1"
                                                    value={d.id_filiere}
                                                    onChange={(e) => {
                                                        const found = referentiels.filieres.find(
                                                            (x) => String(x.id) === String(e.target.value)
                                                        );
                                                        updateListItem('diplomes', idx, {
                                                            id_filiere: e.target.value,
                                                            filiere: found?.libelle ?? d.filiere,
                                                        });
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
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs py-1"
                                                    value={d.etablissement}
                                                    onChange={(e) =>
                                                        updateListItem('diplomes', idx, {
                                                            etablissement: e.target.value,
                                                        })
                                                    }
                                                />
                                            ) : (
                                                d.etablissement || '—'
                                            )}
                                        </td>
                                        <td className="py-2.5 pr-3 font-medium text-slate-700">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    className="phaos-input text-xs py-1 w-24"
                                                    value={d.annee}
                                                    onChange={(e) =>
                                                        updateListItem('diplomes', idx, { annee: e.target.value })
                                                    }
                                                />
                                            ) : (
                                                d.annee || '—'
                                            )}
                                        </td>
                                        {isEditing && peutEditer && (
                                            <td className="py-2.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => removeListItem('diplomes', idx)}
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

            {/* Compétences & Langues */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Compétences */}
                <div className="phaos-card space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                        <h3 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                            Compétences
                        </h3>
                        {isEditing && peutEditer && (
                            <button
                                type="button"
                                onClick={() =>
                                    setData('competences', [
                                        ...data.competences,
                                        {
                                            id: null,
                                            id_competence: referentiels.competences?.[0]?.id ?? '',
                                            libelle: referentiels.competences?.[0]?.descri ?? '',
                                            niveau: 3,
                                        },
                                    ])
                                }
                                className="text-xs font-bold text-orange-600 hover:underline"
                            >
                                + Ajouter
                            </button>
                        )}
                    </div>

                    {data.competences.length === 0 ? (
                        <p className="text-xs text-slate-500">Aucune compétence enregistrée.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100 text-sm">
                            {data.competences.map((comp, idx) => (
                                <li
                                    key={comp.id ?? `new-comp-${idx}`}
                                    className="py-2.5 flex items-center justify-between gap-2"
                                >
                                    {isEditing && referentiels.competences?.length > 0 ? (
                                        <select
                                            className="phaos-input text-xs py-1 flex-1"
                                            value={comp.id_competence}
                                            onChange={(e) => {
                                                const found = referentiels.competences.find(
                                                    (x) => String(x.id) === String(e.target.value)
                                                );
                                                updateListItem('competences', idx, {
                                                    id_competence: e.target.value,
                                                    libelle: found?.descri ?? comp.libelle,
                                                });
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
                                        {isEditing && peutEditer ? (
                                            <>
                                                <select
                                                    className="phaos-input text-xs py-1 w-24"
                                                    value={comp.niveau}
                                                    onChange={(e) =>
                                                        updateListItem('competences', idx, {
                                                            niveau: Number(e.target.value),
                                                        })
                                                    }
                                                >
                                                    {[1, 2, 3, 4, 5].map((n) => (
                                                        <option key={n} value={n}>
                                                            Niv. {n}/5
                                                        </option>
                                                    ))}
                                                </select>
                                                <button
                                                    type="button"
                                                    onClick={() => removeListItem('competences', idx)}
                                                    className="text-xs font-bold text-red-600 hover:underline"
                                                >
                                                    Suppr.
                                                </button>
                                            </>
                                        ) : (
                                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#FFF7ED] text-phaos-navy">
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
                        {isEditing && peutEditer && (
                            <button
                                type="button"
                                onClick={() =>
                                    setData('langues', [
                                        ...data.langues,
                                        {
                                            id: null,
                                            id_langue: referentiels.langues?.[0]?.id ?? '',
                                            libelle: referentiels.langues?.[0]?.libelle ?? '',
                                            niveau: 3,
                                        },
                                    ])
                                }
                                className="text-xs font-bold text-orange-600 hover:underline"
                            >
                                + Ajouter
                            </button>
                        )}
                    </div>

                    {data.langues.length === 0 ? (
                        <p className="text-xs text-slate-500">Aucune langue enregistrée.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100 text-sm">
                            {data.langues.map((lang, idx) => (
                                <li
                                    key={lang.id ?? `new-lang-${idx}`}
                                    className="py-2.5 flex items-center justify-between gap-2"
                                >
                                    {isEditing && referentiels.langues?.length > 0 ? (
                                        <select
                                            className="phaos-input text-xs py-1 flex-1"
                                            value={lang.id_langue}
                                            onChange={(e) => {
                                                const found = referentiels.langues.find(
                                                    (x) => String(x.id) === String(e.target.value)
                                                );
                                                updateListItem('langues', idx, {
                                                    id_langue: e.target.value,
                                                    libelle: found?.libelle ?? lang.libelle,
                                                });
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
                                        {isEditing && peutEditer ? (
                                            <>
                                                <select
                                                    className="phaos-input text-xs py-1 w-24"
                                                    value={lang.niveau}
                                                    onChange={(e) =>
                                                        updateListItem('langues', idx, {
                                                            niveau: Number(e.target.value),
                                                        })
                                                    }
                                                >
                                                    {[1, 2, 3, 4, 5].map((n) => (
                                                        <option key={n} value={n}>
                                                            Niv. {n}/5
                                                        </option>
                                                    ))}
                                                </select>
                                                <button
                                                    type="button"
                                                    onClick={() => removeListItem('langues', idx)}
                                                    className="text-xs font-bold text-red-600 hover:underline"
                                                >
                                                    Suppr.
                                                </button>
                                            </>
                                        ) : (
                                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#FFF7ED] text-phaos-navy">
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
    );
}
