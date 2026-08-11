import { formatDistanceToNow } from 'date-fns';
import RoleBadge from '../common/RoleBadge';
import { canClaimSwap } from '../../utils/swapValidation';
import type { Employee, Shift, ShiftSwapRequest } from '../../lib/types';

interface SwapRequestCardProps {
  swap: ShiftSwapRequest & { shift: Shift; createdAt?: string };
  currentEmployee: Employee | null;
  onClaim: (swapId: string) => void;
  claiming?: boolean;
}

export function SwapRequestCard({ swap, currentEmployee, onClaim, claiming }: SwapRequestCardProps) {
  const eligibility = currentEmployee
    ? canClaimSwap(currentEmployee, swap)
    : { eligible: false, reason: 'Sign in to claim shifts' };

  const postedAt = swap.createdAt
    ? formatDistanceToNow(new Date(swap.createdAt), { addSuffix: true })
    : null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {new Date(swap.shift.date).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </p>
          <p className="text-sm text-slate-600">
            {swap.shift.startTime} – {swap.shift.endTime}
          </p>
        </div>
        <RoleBadge role={swap.shift.role} />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Posted by {swap.requestedBy?.name ?? 'Unknown'}</span>
        {postedAt && <span>{postedAt}</span>}
      </div>

      <button
        type="button"
        disabled={!eligibility.eligible || claiming}
        onClick={() => onClaim(swap.id)}
        className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
        aria-disabled={!eligibility.eligible || claiming}
      >
        {claiming ? 'Claiming…' : eligibility.eligible ? 'Claim Shift' : eligibility.reason}
      </button>
    </div>
  );
}

export default SwapRequestCard;
