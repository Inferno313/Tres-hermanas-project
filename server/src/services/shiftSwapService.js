/**
 * Tres Hermanas — Shift Swap Marketplace (Feature 7)
 *
 * Business logic for posting, claiming, and approving/rejecting shift swaps.
 * Route handlers in routes/shiftSwaps.js stay thin and call into this module.
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

/**
 * Resolve the Employee record for the authenticated caller.
 * req.user only carries a clerkUserId (set by requireAuth) — every write
 * action needs the underlying Employee row to check role/ownership.
 */
async function resolveEmployeeFromClerkUserId(clerkUserId) {
  return prisma.employee.findUnique({ where: { clerkUserId } });
}

/**
 * Returns { eligible: boolean, reason?: string, shift? } for posting a swap.
 * Caller must be the shift's currently assigned employee, the shift's
 * schedule must be PUBLISHED, and the shift must not be locked.
 */
async function checkCanPostSwap(shiftId, employee) {
  const shift = await prisma.shift.findUnique({
    where: { id: shiftId },
    include: { schedule: true },
  });

  if (!shift || shift.deletedAt) {
    return { eligible: false, reason: 'Shift not found' };
  }
  if (!employee) {
    return { eligible: false, reason: 'No employee profile linked to this account' };
  }
  if (shift.employeeId !== employee.id) {
    return { eligible: false, reason: 'You are not assigned to this shift' };
  }
  if (shift.schedule.status !== 'PUBLISHED') {
    return { eligible: false, reason: 'Shift is not on a published schedule' };
  }
  if (shift.isLocked) {
    return { eligible: false, reason: 'Shift is locked' };
  }

  const existingActive = await prisma.shiftSwapRequest.findFirst({
    where: { shiftId, status: { in: ['OPEN', 'CLAIMED'] } },
  });
  if (existingActive) {
    return { eligible: false, reason: 'This shift already has an active swap request' };
  }

  return { eligible: true, shift };
}

/**
 * Returns { eligible: boolean, reason?: string, swap? } for claiming a swap.
 * Claiming employee must have the matching role and not be the poster.
 */
async function checkCanClaimSwap(swapId, employee) {
  const swap = await prisma.shiftSwapRequest.findUnique({
    where: { id: swapId },
    include: { shift: true },
  });

  if (!swap) {
    return { eligible: false, reason: 'Swap request not found' };
  }
  if (!employee) {
    return { eligible: false, reason: 'No employee profile linked to this account' };
  }
  if (swap.status !== 'OPEN') {
    return { eligible: false, reason: `Swap is already ${swap.status.toLowerCase()}` };
  }
  if (swap.requestedById === employee.id) {
    return { eligible: false, reason: 'You cannot claim your own shift' };
  }
  if (swap.shift.role !== employee.role) {
    return { eligible: false, reason: `Role mismatch: shift requires ${swap.shift.role}` };
  }

  return { eligible: true, swap };
}

/**
 * Write an AuditLog row for a swap status transition.
 */
async function logSwapAudit({ entityId, action, performedBy, before, after }) {
  await prisma.auditLog.create({
    data: {
      entityType: 'SHIFT_SWAP',
      entityId,
      action,
      performedBy,
      diff: { before, after },
    },
  });
}

module.exports = {
  resolveEmployeeFromClerkUserId,
  checkCanPostSwap,
  checkCanClaimSwap,
  logSwapAudit,
};
