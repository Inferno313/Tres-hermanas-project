/**
 * Tres Hermanas — Employee Directory routes (Feature 6)
 * Full CRUD + availability template + time-off requests.
 * Route handlers stay thin; query/mutation logic lives in services/employeeService.js.
 */
const express = require('express');
const { body, query, validationResult } = require('express-validator');

const { requireAuth } = require('../middleware/auth');
const employeeService = require('../services/employeeService');

const router = express.Router();

// ─── Validation helpers ──────────────────────────────────────────────────────
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

const ROLE_VALUES = ['SERVER', 'BUSSER'];
const ACCESS_LEVEL_VALUES = ['STAFF', 'MANAGER'];
const TIME_OFF_STATUS_VALUES = ['APPROVED', 'DENIED'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/; // "HH:MM" 24-hour

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/employees
// ?role=SERVER|BUSSER  ?isActive=true|false  ?search=name  ?page=  ?limit=
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  requireAuth,
  [
    query('role').optional().isIn(ROLE_VALUES),
    query('isActive').optional().isIn(['true', 'false']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { role, isActive, search, page = 1, limit = 50 } = req.query;
      const result = await employeeService.listEmployees({ role, isActive, search, page, limit });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/employees
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/',
  requireAuth,
  [
    body('name').trim().notEmpty().withMessage('name is required'),
    body('role').isIn(ROLE_VALUES).withMessage('role must be SERVER or BUSSER'),
    body('accessLevel').optional().isIn(ACCESS_LEVEL_VALUES).withMessage('accessLevel must be STAFF or MANAGER'),
    body('email').isEmail().withMessage('a valid email is required'),
    body('phone').optional({ nullable: true }).isString(),
    body('clerkUserId').optional({ nullable: true }).isString(),
    body('maxWeeklyHours').optional().isInt({ min: 1, max: 80 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const employee = await employeeService.createEmployee(req.body);
      res.status(201).json({ employee });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'An employee with that email already exists' });
      }
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/employees/:id
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const employee = await employeeService.getEmployeeProfile(req.params.id);
    if (!employee) return res.status(404).json({ error: 'Employee not found' });
    res.json({ employee });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/employees/:id
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id',
  requireAuth,
  [
    body('name').optional().trim().notEmpty(),
    body('role').optional().isIn(ROLE_VALUES),
    body('accessLevel').optional().isIn(ACCESS_LEVEL_VALUES).withMessage('accessLevel must be STAFF or MANAGER'),
    body('email').optional().isEmail(),
    body('phone').optional({ nullable: true }).isString(),
    body('maxWeeklyHours').optional().isInt({ min: 1, max: 80 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const employee = await employeeService.updateEmployee(req.params.id, req.body);
      res.json({ employee });
    } catch (err) {
      if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Employee not found' });
      }
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'An employee with that email already exists' });
      }
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/v1/employees/:id  — soft delete (deactivate)
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const employee = await employeeService.softDeleteEmployee(req.params.id);
    res.json({ employee, message: 'Employee deactivated' });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Employee not found' });
    }
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/v1/employees/:id/availability
// Body: [{ dayOfWeek, startTime, endTime }, ...] — replaces the full week
// ─────────────────────────────────────────────────────────────────────────────
router.put(
  '/:id/availability',
  requireAuth,
  [
    body().isArray().withMessage('body must be an array of availability windows'),
    body('*.dayOfWeek').isInt({ min: 0, max: 6 }),
    body('*.startTime').matches(TIME_RE).withMessage('startTime must be HH:MM'),
    body('*.endTime').matches(TIME_RE).withMessage('endTime must be HH:MM'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const windows = req.body;
      for (const w of windows) {
        if (w.startTime >= w.endTime) {
          return res.status(400).json({
            error: `Invalid window for day ${w.dayOfWeek}: startTime must be before endTime`,
          });
        }
      }

      const availability = await employeeService.replaceAvailability(req.params.id, windows);
      res.json({ availability });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/employees/:id/time-off
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/time-off', requireAuth, async (req, res, next) => {
  try {
    const timeOffRequests = await employeeService.listTimeOffRequests(req.params.id);
    res.json({ timeOffRequests });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/employees/:id/time-off
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/:id/time-off',
  requireAuth,
  [
    body('date').isISO8601().withMessage('date must be a valid ISO date'),
    body('reason').optional({ nullable: true }).isString(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const request = await employeeService.createTimeOffRequest(req.params.id, req.body);
      res.status(201).json({ timeOffRequest: request });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/employees/:id/time-off/:requestId
// Body: { status: 'APPROVED' | 'DENIED' }
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id/time-off/:requestId',
  requireAuth,
  [body('status').isIn(TIME_OFF_STATUS_VALUES).withMessage('status must be APPROVED or DENIED')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const request = await employeeService.updateTimeOffStatus(
        req.params.id,
        req.params.requestId,
        req.body.status
      );
      if (!request) return res.status(404).json({ error: 'Time-off request not found' });
      res.json({ timeOffRequest: request });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
