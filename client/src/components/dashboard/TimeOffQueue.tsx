import { useState } from 'react';
import api from '../../lib/api';
import type { PendingTimeOff } from '../../hooks/useDashboardPolling';

interface Props {
  requests: PendingTimeOff[];
  onDecided: () => void;
}

export function TimeOffQueue({ requests, onDecided }: Props) {
  const [decidingId, setDecidingId] = useState<string | null>(null);

  async function decide(req: PendingTimeOff, status: 'APPROVED' | 'DENIED') {
    setDecidingId(req.requestId);
    try {
      await api.patch(`/employees/${req.employeeId}/time-off/${req.requestId}`, { status });
      onDecided();
    } finally {
      setDecidingId(null);
    }
  }

  if (requests.length === 0) {
    return <p className="text-sm text-slate-500">No pending time-off requests.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {requests.map((req) => (
        <li
          key={req.requestId}
          className="flex flex-col gap-2 rounded-md border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-medium text-slate-800">{req.employeeName}</p>
            <p className="text-xs text-slate-500">
              {new Date(`${req.date}T00:00:00Z`).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              })}
              {req.reason ? ` · ${req.reason}` : ''}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={decidingId === req.requestId}
              onClick={() => void decide(req, 'APPROVED')}
              className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={decidingId === req.requestId}
              onClick={() => void decide(req, 'DENIED')}
              className="rounded-md bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50"
            >
              Deny
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default TimeOffQueue;
