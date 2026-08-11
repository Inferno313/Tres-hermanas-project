/**
 * Chemistry Scoring routes (Feature 2) — CRUD for employee pair risk scores
 * plus a matrix endpoint for the ChemistryMatrix UI.
 */
const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');

const { requireAuth } = require('../middleware/auth');
const { normalizePair, buildMatrix } = require('../services/chemistryService');

const router = express.Router();
const prisma = new PrismaClient();

const RISK_LEVELS = ['GREEN', 'YELLOW', 'RED'];

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/chemistry
// List all scores; optional ?employeeId= filters to pairs involving that employee.
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  requireAuth,
  [query('employeeId').optional().isString()],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { employeeId } = req.query;

      const where = employeeId
        ? { OR: [{ employeeAId: employeeId }, { employeeBId: employeeId }] }
        : {};

      const scores = await prisma.chemistryScore.findMany({
        where,
        include: {
          employeeA: { select: { id: true, name: true } },
          employeeB: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
      });

      res.json({ scores });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/chemistry/matrix
// N×N adjacency payload for the ChemistryMatrix UI. Declared before /:id so
// "matrix" is never captured as an :id param.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/matrix', requireAuth, async (req, res, next) => {
  try {
    const [employees, scores] = await Promise.all([
      prisma.employee.findMany({
        where: { isActive: true, deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.chemistryScore.findMany(),
    ]);

    res.json(buildMatrix(employees, scores));
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/chemistry
// Upsert a score for a pair — re-scoring the same pair updates it rather than
// erroring on the unique [employeeAId, employeeBId] constraint.
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/',
  requireAuth,
  [
    body('employeeAId').isString().notEmpty(),
    body('employeeBId').isString().notEmpty(),
    body('riskLevel').isIn(RISK_LEVELS).withMessage(`riskLevel must be one of ${RISK_LEVELS.join(', ')}`),
    body('notes').optional().isString(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { employeeAId: rawA, employeeBId: rawB, riskLevel, notes } = req.body;

      if (rawA === rawB) {
        return res.status(400).json({ error: 'employeeAId and employeeBId must be different employees' });
      }

      const [employeeAId, employeeBId] = normalizePair(rawA, rawB);

      const score = await prisma.chemistryScore.upsert({
        where: { employeeAId_employeeBId: { employeeAId, employeeBId } },
        update: { riskLevel, notes },
        create: { employeeAId, employeeBId, riskLevel, notes },
        include: {
          employeeA: { select: { id: true, name: true } },
          employeeB: { select: { id: true, name: true } },
        },
      });

      res.status(201).json({ score });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/chemistry/:id
// Update riskLevel and/or notes.
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:id',
  requireAuth,
  [
    param('id').isString().notEmpty(),
    body('riskLevel').optional().isIn(RISK_LEVELS).withMessage(`riskLevel must be one of ${RISK_LEVELS.join(', ')}`),
    body('notes').optional().isString(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { riskLevel, notes } = req.body;

      const existing = await prisma.chemistryScore.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Chemistry score not found' });
      }

      const score = await prisma.chemistryScore.update({
        where: { id },
        data: {
          ...(riskLevel !== undefined && { riskLevel }),
          ...(notes !== undefined && { notes }),
        },
        include: {
          employeeA: { select: { id: true, name: true } },
          employeeB: { select: { id: true, name: true } },
        },
      });

      res.json({ score });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/v1/chemistry/:id
// Remove a score — the pair reverts to unrated/neutral (treated as GREEN by
// the scheduling engine's own getPairRisk default).
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;

    const existing = await prisma.chemistryScore.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Chemistry score not found' });
    }

    await prisma.chemistryScore.delete({ where: { id } });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
