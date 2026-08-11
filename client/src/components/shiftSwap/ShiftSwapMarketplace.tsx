import { useCallback, useEffect, useState } from 'react';
import api from '../../lib/api';
import SwapRequestCard from './SwapRequestCard';
import type { Employee, Shift, ShiftSwapRequest } from '../../lib/types';

type OpenSwap = ShiftSwapRequest & { shift: Shift; createdAt?: string };

interface ShiftSwapMarketplaceProps {
  currentEmployee?: Employee | null;
}

export function ShiftSwapMarketplace({ currentEmployee = null }: ShiftSwapMarketplaceProps) {
  const [swaps, setSwaps] = useState<OpenSwap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const loadSwaps = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get('/shift-swaps', { params: { status: 'OPEN' } });
      setSwaps(res.data.shiftSwaps ?? []);
    } catch {
      setError('Could not load open shifts. Try again shortly.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSwaps();
  }, [loadSwaps]);

  async function handleClaim(swapId: string) {
    setClaimingId(swapId);
    try {
      await api.patch(`/shift-swaps/${swapId}/claim`);
      await loadSwaps();
    } catch {
      setError('Could not claim that shift — it may have just been taken.');
    } finally {
      setClaimingId(null);
    }
  }

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-500">Loading open shifts…</div>;
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Open Shifts</h2>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {swaps.length === 0 ? (
        <p className="text-sm text-slate-500">No open shifts right now. Check back later.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {swaps.map((swap) => (
            <SwapRequestCard
              key={swap.id}
              swap={swap}
              currentEmployee={currentEmployee}
              onClaim={handleClaim}
              claiming={claimingId === swap.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default ShiftSwapMarketplace;
