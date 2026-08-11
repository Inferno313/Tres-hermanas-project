import { useCallback, useEffect, useState } from 'react';
import api from '../../lib/api';
import RoleBadge from '../common/RoleBadge';
import type { Shift, ShiftSwapRequest } from '../../lib/types';

type ClaimedSwap = ShiftSwapRequest & { shift: Shift };

/**
 * Manager view of swaps awaiting a decision. Fetches its own data and takes
 * no required props, so it drops into the Operations Dashboard's AlertsPanel
 * (or anywhere else) without wiring.
 */
export function SwapApprovalQueue() {
  const [swaps, setSwaps] = useState<ClaimedSwap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const loadSwaps = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/shift-swaps', { params: { status: 'CLAIMED' } });
      setSwaps(res.data.shiftSwaps ?? []);
    } catch {
      setSwaps([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSwaps();
  }, [loadSwaps]);

  async function decide(swapId: string, decision: 'APPROVED' | 'REJECTED') {
    setDecidingId(swapId);
    try {
      await api.patch(`/shift-swaps/${swapId}/approve`, { decision });
      await loadSwaps();
    } finally {
      setDecidingId(null);
    }
  }

  if (isLoading) {
    return <div className="text-sm text-slate-500">Loading pending swaps…</div>;
  }

  if (swaps.length === 0) {
    return <p className="text-sm text-slate-500">No swaps awaiting approval.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {swaps.map((swap) => (
        <li
          key={swap.id}
          className="flex flex-col gap-2 rounded-md border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <RoleBadge role={swap.shift.role} />
            <span className="text-sm text-slate-700">
              {new Date(swap.shift.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
              · {swap.shift.startTime}–{swap.shift.endTime} · {swap.requestedBy?.name} → {swap.claimedBy?.name}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={decidingId === swap.id}
              onClick={() => decide(swap.id, 'APPROVED')}
              className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={decidingId === swap.id}
              onClick={() => decide(swap.id, 'REJECTED')}
              className="rounded-md bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default SwapApprovalQueue;
