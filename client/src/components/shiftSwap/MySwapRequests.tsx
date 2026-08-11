import { useEffect, useState } from 'react';
import api from '../../lib/api';
import RoleBadge from '../common/RoleBadge';
import type { Shift, ShiftSwapRequest, SwapStatus } from '../../lib/types';

type MySwap = ShiftSwapRequest & { shift: Shift };

const STATUS_STYLES: Record<SwapStatus, string> = {
  OPEN: 'bg-slate-100 text-slate-700',
  CLAIMED: 'bg-yellow-100 text-yellow-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
};

interface MySwapRequestsProps {
  employeeId: string;
}

export function MySwapRequests({ employeeId }: MySwapRequestsProps) {
  const [swaps, setSwaps] = useState<MySwap[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    api
      .get('/shift-swaps', { params: { employeeId } })
      .then((res) => {
        if (!cancelled) setSwaps(res.data.shiftSwaps ?? []);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  if (isLoading) {
    return <div className="p-4 text-sm text-slate-500">Loading your swaps…</div>;
  }

  if (swaps.length === 0) {
    return <p className="p-4 text-sm text-slate-500">You haven't posted or claimed any swaps yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2 p-4">
      <h3 className="text-sm font-semibold text-slate-900">My Swap Requests</h3>
      <ul className="flex flex-col gap-2">
        {swaps.map((swap) => {
          const isMine = swap.requestedById === employeeId;
          return (
            <li
              key={swap.id}
              className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium text-slate-900">
                  {new Date(swap.shift.date).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  · {swap.shift.startTime}–{swap.shift.endTime}
                </span>
                <span className="text-xs text-slate-500">{isMine ? 'Posted by you' : 'Claimed by you'}</span>
              </div>
              <div className="flex items-center gap-2">
                <RoleBadge role={swap.shift.role} />
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[swap.status]}`}
                >
                  {swap.status}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default MySwapRequests;
