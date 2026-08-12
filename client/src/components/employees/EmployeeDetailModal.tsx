import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Employee, TimeOffRequest } from '../../lib/types';
import { AvailabilityGrid, type AvailabilityWindow } from './AvailabilityGrid';

type Tab = 'profile' | 'availability' | 'timeoff';

interface Props {
  employeeId: string;
  onClose: () => void;
  onChanged: (employee: Employee) => void;
  onDeactivated: (employeeId: string) => void;
}

export function EmployeeDetailModal({ employeeId, onClose, onChanged, onDeactivated }: Props) {
  const [tab, setTab] = useState<Tab>('profile');
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [timeOff, setTimeOff] = useState<TimeOffRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileDraft, setProfileDraft] = useState<Partial<Employee>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/employees/${employeeId}`)
      .then(({ data }) => {
        if (cancelled) return;
        setEmployee(data.employee);
        setProfileDraft(data.employee);
        setTimeOff(data.employee.timeOffRequests ?? []);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  async function saveProfile() {
    setSaving(true);
    try {
      const { data } = await api.patch(`/employees/${employeeId}`, {
        name: profileDraft.name,
        role: profileDraft.role,
        accessLevel: profileDraft.accessLevel,
        email: profileDraft.email,
        phone: profileDraft.phone,
        maxWeeklyHours: profileDraft.maxWeeklyHours,
      });
      setEmployee(data.employee);
      onChanged(data.employee);
    } finally {
      setSaving(false);
    }
  }

  async function deactivate() {
    setSaving(true);
    try {
      await api.delete(`/employees/${employeeId}`);
      onDeactivated(employeeId);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function saveAvailability(windows: AvailabilityWindow[]) {
    setSaving(true);
    try {
      await api.put(`/employees/${employeeId}/availability`, windows);
    } finally {
      setSaving(false);
    }
  }

  async function decideTimeOff(requestId: string, status: 'APPROVED' | 'DENIED') {
    const { data } = await api.patch(`/employees/${employeeId}/time-off/${requestId}`, { status });
    setTimeOff((prev) => prev.map((r) => (r.id === requestId ? data.timeOffRequest : r)));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{employee?.name ?? 'Employee'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        <div className="mb-4 flex gap-1 border-b border-slate-200">
          {(['profile', 'availability', 'timeoff'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-2 text-sm font-medium capitalize ${
                tab === t ? 'border-b-2 border-slate-900 text-slate-900' : 'text-slate-500'
              }`}
            >
              {t === 'timeoff' ? 'Time-Off' : t}
            </button>
          ))}
        </div>

        {loading || !employee ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            {tab === 'profile' && (
              <div className="flex flex-col gap-3">
                <label className="text-sm">
                  Name
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={profileDraft.name ?? ''}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label className="text-sm">
                  Role
                  <select
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={profileDraft.role ?? 'SERVER'}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, role: e.target.value as Employee['role'] }))
                    }
                  >
                    <option value="SERVER">Server</option>
                    <option value="BUSSER">Busser</option>
                  </select>
                </label>
                <label className="text-sm">
                  Email
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={profileDraft.email ?? ''}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                  />
                </label>
                <label className="text-sm">
                  Phone
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={profileDraft.phone ?? ''}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={profileDraft.accessLevel === 'MANAGER'}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, accessLevel: e.target.checked ? 'MANAGER' : 'STAFF' }))
                    }
                  />
                  Owner/Manager access (can send broadcast SMS)
                </label>
                <label className="text-sm">
                  Max Weekly Hours
                  <input
                    type="number"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={profileDraft.maxWeeklyHours ?? 40}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, maxWeeklyHours: Number(e.target.value) }))
                    }
                  />
                </label>

                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={deactivate}
                    disabled={saving}
                    className="rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Deactivate
                  </button>
                  <button
                    type="button"
                    onClick={saveProfile}
                    disabled={saving}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            )}

            {tab === 'availability' && (
              <AvailabilityGrid
                initial={employee.availability}
                saving={saving}
                onSave={saveAvailability}
              />
            )}

            {tab === 'timeoff' && (
              <div className="flex flex-col gap-2">
                {timeOff.length === 0 && (
                  <p className="text-sm text-slate-500">No time-off requests.</p>
                )}
                {timeOff.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 p-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-800">
                        {new Date(req.date).toLocaleDateString()}
                      </p>
                      {req.reason && <p className="text-xs text-slate-500">{req.reason}</p>}
                    </div>
                    {req.status === 'PENDING' ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => decideTimeOff(req.id, 'APPROVED')}
                          className="rounded border border-green-300 px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => decideTimeOff(req.id, 'DENIED')}
                          className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          Deny
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          req.status === 'APPROVED'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default EmployeeDetailModal;
