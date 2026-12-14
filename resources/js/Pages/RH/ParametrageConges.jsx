import React from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, CalendarCog, Plus, Save, Trash2 } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

export default function ParametrageConges({ parametres = {} }) {
    const { flash, errors } = usePage().props;

    const { data, setData, put, processing } = useForm({
        solde_initial: parametres.solde_initial ?? 0,
        anciennete_minimale_mois: parametres.anciennete_minimale_mois ?? 12,
        acquisition_mensuelle: parametres.acquisition_mensuelle ?? 2.5,
        plafond_annuel: parametres.plafond_annuel ?? 30,
        delais_prevenance: Array.isArray(parametres.delais_prevenance)
            ? parametres.delais_prevenance.map((d) => ({
                  max_jours: d.max_jours ?? '',
                  preavis_jours: d.preavis_jours ?? '',
                  label: d.label ?? '',
              }))
            : [],
    });

    const ajouterTranche = () => {
        setData('delais_prevenance', [
            ...data.delais_prevenance,
            { max_jours: '', preavis_jours: '', label: '' },
        ]);
    };

    const modifierTranche = (index, champ, valeur) => {
        const next = [...data.delais_prevenance];
        next[index] = { ...next[index], [champ]: valeur };
        setData('delais_prevenance', next);
    };

    const supprimerTranche = (index) => {
        setData(
            'delais_prevenance',
            data.delais_prevenance.filter((_, i) => i !== index)
        );
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        put(route('rh.parametrage.conges.update'), {
            preserveScroll: true,
        });
    };

    return (
        <AuthenticatedLayout>
            <Head title="Paramétrage des congés" />

            <div className="max-w-5xl mx-auto space-y-6 pb-12">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-4">
                    <div>
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mb-1"
                        >
                            <ArrowLeft size={13} />
                            <span>Retour au tableau de bord</span>
                        </Link>
                        <h1 className="text-xl font-bold text-phaos-navy flex items-center gap-2">
                            <CalendarCog size={20} className="text-orange-600" />
                            <span>Paramétrage des congés</span>
                        </h1>
                        <p className="text-xs text-slate-500">
                            Les modifications sont enregistrées automatiquement et appliquées immédiatement sans redémarrage ni commande.
                        </p>
                    </div>
                </div>

                {flash?.success && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm font-medium">
                        {flash.success}
                    </div>
                )}

                {Object.keys(errors || {}).length > 0 && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold space-y-1">
                        {Object.values(errors).map((err, idx) => (
                            <div key={idx}>{err}</div>
                        ))}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Taux et règles d'ancienneté */}
                    <div className="phaos-card space-y-4">
                        <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider border-b pb-2">
                            Acquisition & Ancienneté
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Taux mensuel (jours / mois)
                                </label>
                                <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="31"
                                    className="phaos-input text-sm"
                                    value={data.acquisition_mensuelle}
                                    onChange={(e) => setData('acquisition_mensuelle', e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Plafond annuel (jours)
                                </label>
                                <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="365"
                                    className="phaos-input text-sm"
                                    value={data.plafond_annuel}
                                    onChange={(e) => setData('plafond_annuel', e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Ancienneté minimale (mois)
                                </label>
                                <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    max="120"
                                    className="phaos-input text-sm"
                                    value={data.anciennete_minimale_mois}
                                    onChange={(e) => setData('anciennete_minimale_mois', e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Solde initial nouveau collab. (jours)
                                </label>
                                <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="365"
                                    className="phaos-input text-sm"
                                    value={data.solde_initial}
                                    onChange={(e) => setData('solde_initial', e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Délais de prévenance */}
                    <div className="phaos-card space-y-4">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h2 className="text-xs font-bold text-phaos-navy uppercase tracking-wider">
                                Délais de prévenance (selon durée du congé)
                            </h2>
                            <button
                                type="button"
                                onClick={ajouterTranche}
                                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline"
                            >
                                <Plus size={14} />
                                <span>Ajouter une tranche</span>
                            </button>
                        </div>

                        <div className="space-y-3">
                            {data.delais_prevenance.map((tranche, idx) => (
                                <div
                                    key={idx}
                                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-slate-50/70 p-3 rounded-lg border border-slate-200/70"
                                >
                                    <div className="md:col-span-2">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Durée max (jours)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.5"
                                            className="phaos-input text-xs"
                                            value={tranche.max_jours}
                                            onChange={(e) => modifierTranche(idx, 'max_jours', e.target.value)}
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Préavis requis (jours)
                                        </label>
                                        <input
                                            type="number"
                                            step="1"
                                            min="0"
                                            className="phaos-input text-xs"
                                            value={tranche.preavis_jours}
                                            onChange={(e) => modifierTranche(idx, 'preavis_jours', e.target.value)}
                                        />
                                    </div>

                                    <div className="md:col-span-7">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Libellé explicatif
                                        </label>
                                        <input
                                            type="text"
                                            className="phaos-input text-xs"
                                            placeholder="Ex: 1 mois à l'avance pour un congé de 2 à 5 jours"
                                            value={tranche.label}
                                            onChange={(e) => modifierTranche(idx, 'label', e.target.value)}
                                        />
                                    </div>

                                    <div className="md:col-span-1 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => supprimerTranche(idx)}
                                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Supprimer la tranche"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="phaos-btn-primary inline-flex items-center gap-2 text-xs font-bold px-5 py-2.5 disabled:opacity-50"
                        >
                            <Save size={15} />
                            <span>{processing ? 'Enregistrement...' : 'Enregistrer les paramètres'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}