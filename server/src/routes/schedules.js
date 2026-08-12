const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { startOfWeek, parseISO, isValid } = require('date-fns');

const { generateSchedule } = require('../services/schedulingEngine');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// ─── Validation helpers ──────────────────────────────────────────────────────
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/schedules/generate
// Auto-generate a weekly schedule from availability and chemistry data.
// Returns the created Schedule with all Shifts (and any gaps/warnings).
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/generate',
  requireAuth,
  [
    body('weekStartDate')
      .isISO8601()
      .withMessage('weekStartDate must be a valid ISO date (YYYY-MM-DD)'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { weekStartDate: weekStartDateStr } = req.body;
      const createdBy = req.user.clerkUserId;

      // Normalize to Monday midnight UTC
      const weekStartDate = startOfWeek(parseISO(weekStartDateStr), { weekStartsOn: 1 });

      const weekEndDate = new Date(weekStartDate);
      weekEndDate.setDate(weekEndDate.getDate() + 7);

      // Load all active employees with availability
      const employees = await prisma.employee.findMany({
        where: { isActive: true, deletedAt: null },
        include: { availability: true },
      });

      // Load chemistry scores
      const chemistryScores = await prisma.chemistryScore.findMany();

      // Load approved time-off in this week
      const approvedTimeOff = await prisma.timeOffRequest.findMany({
        where: {
          status: 'APPROVED',
          date: { gte: weekStartDate, lt: weekEndDate },
        },
      });

      // Create a DRAFT Schedule row first so we have an ID
      const schedule = await prisma.schedule.create({
        data: {
          weekStartDate,
          status: 'DRAFT',
          createdBy,
        },
      });

      // Run the scheduling engine (pure, no DB calls)
      const { shifts, gaps, warnings } = generateSchedule({
        weekStartDate,
        employees,
        chemistryScores,
        approvedTimeOff,
        scheduleId: schedule.id,
      });

      // Persist generated shifts
      if (shifts.length > 0) {
        await prisma.shift.createMany({
          data: shifts.map(({ scheduleId, employeeId, date, startTime, endTime, role }) => ({
            scheduleId,
            employeeId,
            date,
            startTime,
            endTime,
            role,
          })),
        });
      }

      // Persist coverage gaps as unassigned shifts (employeeId = null)
      for (const gap of gaps) {
        for (let i = 0; i < gap.missingCount; i++) {
          await prisma.shift.create({
            data: {
              scheduleId: schedule.id,
              employeeId: null,
              date:       new Date(gap.date),
              startTime:  gap.startTime,
              endTime:    gap.endTime,
              role:       gap.role,
            },
          });
        }
      }

      // Fetch the full schedule with shifts for the response
      const fullSchedule = await prisma.schedule.findUnique({
        where: { id: schedule.id },
        include: {
          shifts: {
            include: { employee: { select: { id: true, name: true, role: true } } },
            orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
          },
        },
      });

      res.status(201).json({
        schedule: fullSchedule,
        meta: {
          totalShifts:    shifts.length,
          coverageGaps:   gaps.length,
          chemistryAlerts: warnings.length,
        },
        gaps,
        warnings,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/schedules
// List all schedules (optionally filter by status or week).
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, weekStartDate } = req.query;

    const where = { deletedAt: null };
    if (status) where.status = status;
    if (weekStartDate) where.weekStartDate = parseISO(weekStartDate);

    const schedules = await prisma.schedule.findMany({
      where,
      orderBy: { weekStartDate: 'desc' },
      include: { _count: { select: { shifts: true } } },
    });

    res.json({ schedules });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/schedules/:id
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const schedule = await prisma.schedule.findUnique({
      where: { id: req.params.id },
      include: {
        shifts: {
          where:   { deletedAt: null },
          include: { employee: { select: { id: true, name: true, role: true } } },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        },
      },
    });

    if (!schedule || schedule.deletedAt) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    res.json({ schedule });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/schedules/:id/publish
// Change status to PUBLISHED and notify assigned employees.
//
// NOTE: this does NOT lock every shift. Per the PRD ("Manager can lock
// individual shifts to prevent accidental edits after publishing"), locking
// is a separate, per-shift manager action — see PATCH /:id/shifts/:shiftId/lock
// below. Publishing without bulk-locking is also what lets the shift swap
// marketplace exist at all: swaps require a published, non-locked shift.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/publish', requireAuth, async (req, res, next) => {
  try {
    const schedule = await prisma.schedule.findUnique({ where: { id: req.params.id } });

    if (!schedule || schedule.deletedAt) {
      return res.status(404).json({ error: 'Schedule not found' });
    }
    if (schedule.status !== 'DRAFT') {
      return res.status(409).json({ error: `Schedule is already ${schedule.status}` });
    }

    const updated = await prisma.schedule.update({
      where: { id: req.params.id },
      data:  { status: 'PUBLISHED' },
    });

    res.json({ schedule: updated, message: 'Schedule published.' });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/schedules/:id/copy-next-week
// Duplicate this schedule's shifts — including employee assignments — into a
// new DRAFT schedule for the following week. Lets a manager build one week's
// Lunch/Dinner layout once and reuse it instead of re-building from scratch.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/copy-next-week', requireAuth, async (req, res, next) => {
  try {
    const source = await prisma.schedule.findUnique({
      where: { id: req.params.id },
      include: { shifts: { where: { deletedAt: null } } },
    });

    if (!source || source.deletedAt) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    const nextWeekStartDate = new Date(source.weekStartDate);
    nextWeekStartDate.setDate(nextWeekStartDate.getDate() + 7);

    const existing = await prisma.schedule.findFirst({
      where: { weekStartDate: nextWeekStartDate, deletedAt: null },
    });
    if (existing) {
      return res.status(409).json({ error: 'A schedule already exists for next week.' });
    }

    const created = await prisma.schedule.create({
      data: {
        weekStartDate: nextWeekStartDate,
        status: 'DRAFT',
        createdBy: req.user.clerkUserId,
      },
    });

    if (source.shifts.length > 0) {
      await prisma.shift.createMany({
        data: source.shifts.map((s) => {
          const shiftDate = new Date(s.date);
          shiftDate.setDate(shiftDate.getDate() + 7);
          return {
            scheduleId: created.id,
            employeeId: s.employeeId,
            date: shiftDate,
            startTime: s.startTime,
            endTime: s.endTime,
            role: s.role,
            // isLocked intentionally not carried over — a fresh draft
            // shouldn't inherit locks from a previously published week.
          };
        }),
      });
    }

    const fullSchedule = await prisma.schedule.findUnique({
      where: { id: created.id },
      include: {
        shifts: {
          include: { employee: { select: { id: true, name: true, role: true } } },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        },
      },
    });

    res.status(201).json({ schedule: fullSchedule });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/schedules/:id/shifts/:shiftId
// Reassign a shift to a different employee, or clear it (drag-and-drop
// override). `employeeId: null` unassigns the slot — this is what lets the
// schedule builder UI clear a shift's previous occupant when dragging them
// into a different slot. Blocked on locked shifts.
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id/shifts/:shiftId',
  requireAuth,
  [
    body('employeeId')
      .exists({ checkNull: false })
      .withMessage('employeeId is required (use null to unassign)')
      .custom((value) => value === null || typeof value === 'string')
      .withMessage('employeeId must be a string or null'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { id: scheduleId, shiftId } = req.params;
      const { employeeId, startTime, endTime } = req.body;

      const shift = await prisma.shift.findUnique({ where: { id: shiftId } });

      if (!shift || shift.scheduleId !== scheduleId || shift.deletedAt) {
        return res.status(404).json({ error: 'Shift not found' });
      }
      if (shift.isLocked) {
        return res.status(409).json({ error: 'Shift is locked and cannot be modified' });
      }

      if (employeeId === null) {
        const updated = await prisma.shift.update({
          where: { id: shiftId },
          data: {
            employeeId: null,
            ...(startTime && { startTime }),
            ...(endTime && { endTime }),
          },
          include: { employee: { select: { id: true, name: true, role: true } } },
        });
        return res.json({ shift: updated });
      }

      // Validate employee exists and role matches
      const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
      if (!employee || !employee.isActive) {
        return res.status(400).json({ error: 'Employee not found or inactive' });
      }
      if (employee.role !== shift.role) {
        return res.status(400).json({
          error: `Role mismatch: shift requires ${shift.role}, employee is ${employee.role}`,
        });
      }

      const updated = await prisma.shift.update({
        where: { id: shiftId },
        data: {
          employeeId,
          ...(startTime && { startTime }),
          ...(endTime && { endTime }),
        },
        include: { employee: { select: { id: true, name: true, role: true } } },
      });

      res.json({ shift: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/schedules/:id/shifts/:shiftId/lock
// Manager toggles the lock on an individual shift post-publish, per the PRD:
// "Manager can lock individual shifts to prevent accidental edits."
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id/shifts/:shiftId/lock',
  requireAuth,
  [body('isLocked').isBoolean().withMessage('isLocked must be a boolean')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { id: scheduleId, shiftId } = req.params;
      const { isLocked } = req.body;

      const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
      if (!shift || shift.scheduleId !== scheduleId || shift.deletedAt) {
        return res.status(404).json({ error: 'Shift not found' });
      }

      const updated = await prisma.shift.update({
        where: { id: shiftId },
        data: { isLocked },
        include: { employee: { select: { id: true, name: true, role: true } } },
      });

      res.json({ shift: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
