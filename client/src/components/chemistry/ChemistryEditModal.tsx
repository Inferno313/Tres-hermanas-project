import { useState } from 'react';
import api from '../../lib/api';
import type { RiskLevel } from '../../lib/types';

interface ChemistryEditModalProps {
  employeeAId: string;
  employeeBId: string;
  employeeAName: string;
  employeeBName: string;
  scoreId?: string;
  currentRiskLevel?: RiskLevel;
  currentNotes?: string;
  onClose: () => void;
  onSaved: () => void;
}

const RISK_OPTIONS: { value: RiskLevel; label: string; description: string }[] = [
  { value: 'GREEN', label: 'Low risk', description: 'Productive pair, minimal social disruption' },
  { value: 'YELLOW', label: 'Medium risk', description: 'Some chattiness noted; monitor during peak hours' },
  { value: 'RED', label: 'High risk', description: 'Frequent disruption or conflict history' },
];

export function ChemistryEditModal({
  employeeAId,
  employeeBId,
  employeeAName,
  employeeBName,
  scoreId,
  currentRiskLevel,
  currentNotes,
  onClose,
  onSaved,
}: ChemistryEditModalProps) {
  const [riskLevel, setRiskLevel] = useState<RiskLevel>(currentRiskLevel ?? 'GREEN');
  const [notes, setNotes] = useState(currentNotes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      if (scoreId) {
        await api.patch(`/chemistry/${scoreId}`, { riskLevel, notes });
      } else {
        await api.post('/chemistry', { employeeAId, employeeBId, riskLevel, notes });
      }
      onSaved();
      onClose();
    } catch {
      setError('Failed to save chemistry score. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chemistry-modal-title"
    >
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <h2 id="chemistry-modal-title" className="text-base font-semibold text-slate-900">
          {employeeAName} &amp; {employeeBName}
        </h2>
        <p className="mt-1 text-sm text-slate-500">Set the chemistry risk level for this pair.</p>

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Risk level</legend>
          {RISK_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${
                riskLevel === opt.value ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
              }`}
            >
              <input
                type="radio"
                name="riskLevel"
                value={opt.value}
                checked={riskLevel === opt.value}
                onChange={() => setRiskLevel(opt.value)}
                className="mt-1"
              />
              <span>
                <span className="block font-medium text-slate-900">{opt.label}</span>
                <span className="block text-slate-500">{opt.description}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          Notes (optional)
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
            placeholder="e.g. Both worked Friday dinner rush without issue"
          />
        </label>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChemistryEditModal;
