const express = require('express');
const { body, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');

const { requireAuth } = require('../middleware/auth');
const {
  resolveEmployeeFromClerkUserId,
  checkCanPostSwap,
  checkCanClaimSwap,
  logSwapAudit,
} = require('../services/shiftSwapService');

const router = express.Router();
const prisma = new PrismaClient();

const SHIFT_SELECT = {
  id: true,
  scheduleId: true,
  date: true,
  startTime: true,
  endTime: true,
  role: true,
  isLocked: true,
  employeeId: true,
};
const EMPLOYEE_SELECT = { id: true, name: true, role: true };

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/shift-swaps
// List swap requests; optional ?status=OPEN&employeeId= filters.
// employeeId matches either the poster or the claimer.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, employeeId } = req.query;

    const where = {};
    if (status) where.status = status;
    if (employeeId) {
      where.OR = [{ requestedById: employeeId }, { claimedById: employeeId }];
    }

    const swaps = await prisma.shiftSwapRequest.findMany({
      where,
      include: {
        shift: { select: SHIFT_SELECT },
        requestedBy: { select: EMPLOYEE_SELECT },
        claimedBy: { select: EMPLOYEE_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ shiftSwaps: swaps });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/shift-swaps
// Employee posts a shift they cannot work as an open swap request.
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/',
  requireAuth,
  [body('shiftId').notEmpty().withMessage('shiftId is required')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { shiftId } = req.body;
      const employee = await resolveEmployeeFromClerkUserId(req.user.clerkUserId);

      const check = await checkCanPostSwap(shiftId, employee);
      if (!check.eligible) {
        return res.status(400).json({ error: check.reason });
      }

      const swap = await prisma.shiftSwapRequest.create({
        data: { shiftId, requestedById: employee.id, status: 'OPEN' },
        include: {
          shift: { select: SHIFT_SELECT },
          requestedBy: { select: EMPLOYEE_SELECT },
        },
      });

      await logSwapAudit({
        entityId: swap.id,
        action: 'POSTED',
        performedBy: req.user.clerkUserId,
        before: null,
        after: { status: 'OPEN', requestedById: employee.id },
      });

      res.status(201).json({ shiftSwap: swap });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/shift-swaps/:id/claim
// Eligible employee claims an open swap.
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/:id/claim', requireAuth, async (req, res, next) => {
  try {
    const employee = await resolveEmployeeFromClerkUserId(req.user.clerkUserId);

    const check = await checkCanClaimSwap(req.params.id, employee);
    if (!check.eligible) {
      return res.status(400).json({ error: check.reason });
    }

    const updated = await prisma.shiftSwapRequest.update({
      where: { id: req.params.id },
      data: { status: 'CLAIMED', claimedById: employee.id },
      include: {
        shift: { select: SHIFT_SELECT },
        requestedBy: { select: EMPLOYEE_SELECT },
        claimedBy: { select: EMPLOYEE_SELECT },
      },
    });

    await logSwapAudit({
      entityId: updated.id,
      action: 'CLAIMED',
      performedBy: req.user.clerkUserId,
      before: { status: 'OPEN', claimedById: null },
      after: { status: 'CLAIMED', claimedById: employee.id },
    });

    res.json({ shiftSwap: updated });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/shift-swaps/:id/approve
// Manager approves or rejects a claimed swap.
// On APPROVED: shift.employeeId moves to the claimer.
// On REJECTED: swap resets to OPEN and goes back to market.
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id/approve',
  requireAuth,
  [
    body('decision')
      .isIn(['APPROVED', 'REJECTED'])
      .withMessage('decision must be APPROVED or REJECTED'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { decision } = req.body;

      const swap = await prisma.shiftSwapRequest.findUnique({
        where: { id: req.params.id },
        include: { shift: true },
      });

      if (!swap) {
        return res.status(404).json({ error: 'Swap request not found' });
      }
      if (swap.status !== 'CLAIMED') {
        return res.status(409).json({ error: `Swap must be CLAIMED to approve/reject (currently ${swap.status})` });
      }

      let updated;

      if (decision === 'APPROVED') {
        const [, updatedSwap] = await prisma.$transaction([
          prisma.shift.update({
            where: { id: swap.shiftId },
            data: { employeeId: swap.claimedById },
          }),
          prisma.shiftSwapRequest.update({
            where: { id: swap.id },
            data: { status: 'APPROVED' },
            include: {
              shift: { select: SHIFT_SELECT },
              requestedBy: { select: EMPLOYEE_SELECT },
              claimedBy: { select: EMPLOYEE_SELECT },
            },
          }),
        ]);
        updated = updatedSwap;
      } else {
        updated = await prisma.shiftSwapRequest.update({
          where: { id: swap.id },
          data: { status: 'OPEN', claimedById: null },
          include: {
            shift: { select: SHIFT_SELECT },
            requestedBy: { select: EMPLOYEE_SELECT },
            claimedBy: { select: EMPLOYEE_SELECT },
          },
        });
      }

      await logSwapAudit({
        entityId: swap.id,
        action: decision,
        performedBy: req.user.clerkUserId,
        before: { status: 'CLAIMED', employeeId: swap.shift.employeeId },
        after:
          decision === 'APPROVED'
            ? { status: 'APPROVED', employeeId: swap.claimedById }
            : { status: 'OPEN', claimedById: null },
      });

      res.json({ shiftSwap: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
