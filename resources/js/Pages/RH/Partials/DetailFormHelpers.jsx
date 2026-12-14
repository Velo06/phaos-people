import React from 'react';
import { Check, Pencil, X } from 'lucide-react';

export function formatDateFr(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('fr-FR');
}

export function BoutonModeEdition({
    isEditing,
    isSaving,
    onEdit,
    onCancel,
    onSave,
    peutEditer = false,
}) {
    if (!peutEditer) {
        return null;
    }

    if (!isEditing) {
        return (
            <button
                type="button"
                onClick={onEdit}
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
                onClick={onCancel}
                disabled={isSaving}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
                <X size={13} />
                <span>Annuler</span>
            </button>
            <button
                type="button"
                onClick={onSave}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
            >
                <Check size={13} />
                <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
            </button>
        </div>
    );
}

export function ReadOnlyField({ label, value }) {
    return (
        <div>
            <span className="block text-slate-400 text-xs">{label}</span>
            <span className="font-medium text-slate-700">{value || '—'}</span>
        </div>
    );
}

export function EditableInput({ label, value, onChange, type = 'text', placeholder = '' }) {
    return (
        <div>
            <label className="block text-slate-500 text-xs font-semibold mb-1">{label}</label>
            <input
                type={type}
                className="phaos-input text-sm"
                placeholder={placeholder}
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
}