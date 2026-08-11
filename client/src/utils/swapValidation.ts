import type { Employee, Shift, ShiftSwapRequest } from '../lib/types';

export interface SwapEligibility {
  eligible: boolean;
  reason?: string;
}

/**
 * Client-side mirror of the server's shift-swap eligibility checks — used to
 * disable/annotate the "Claim Shift" button before a round-trip. The server
 * (services/shiftSwapService.js) remains the source of truth.
 */
export function canClaimSwap(
  employee: Employee,
  swap: ShiftSwapRequest & { shift: Shift }
): SwapEligibility {
  if (swap.requestedById === employee.id) {
    return { eligible: false, reason: 'Own shift' };
  }
  if (swap.shift.role !== employee.role) {
    return { eligible: false, reason: 'Role mismatch' };
  }
  if (swap.status !== 'OPEN') {
    return { eligible: false, reason: `Swap is already ${swap.status.toLowerCase()}` };
  }
  return { eligible: true };
}
