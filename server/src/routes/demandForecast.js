const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { addDays } = require('date-fns');

const {
  fetchPredictHQEvents,
  fetchTicketmasterEvents,
  mergeForecast,
  cacheForecast,
  getDemandForDate,
} = require('../services/demandForecastService');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/demand-forecast?startDate=&endDate=
// Returns cached-or-DB forecast for the date range.
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  requireAuth,
  [
    query('startDate').isISO8601().withMessage('startDate must be a valid ISO date (YYYY-MM-DD)'),
    query('endDate').isISO8601().withMessage('endDate must be a valid ISO date (YYYY-MM-DD)'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;
      let cursor = new Date(`${startDate}T00:00:00.000Z`);
      const end = new Date(`${endDate}T00:00:00.000Z`);
      const dates = [];
      while (cursor <= end) {
        dates.push(cursor.toISOString().slice(0, 10));
        cursor = addDays(cursor, 1);
      }

      const forecasts = await Promise.all(dates.map((date) => getDemandForDate(date)));
      res.json({ forecasts });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/demand-forecast/refresh
// Forces a re-fetch from both external APIs for the next 7 days.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/refresh', requireAuth, async (req, res, next) => {
  try {
    const startDate = new Date().toISOString().slice(0, 10);
    const endDate = addDays(new Date(), 6).toISOString().slice(0, 10);

    const [hqEvents, tmEvents] = await Promise.all([
      fetchPredictHQEvents(startDate, endDate),
      fetchTicketmasterEvents(startDate, endDate),
    ]);

    const forecasts = mergeForecast([...hqEvents, ...tmEvents], { startDate, endDate });
    await cacheForecast(forecasts);

    res.json({ forecasts, meta: { source: hqEvents.length + tmEvents.length > 0 ? 'live' : 'weekend-heuristic-fallback' } });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/demand-forecast/:date/override
// Manager overrides the demand classification for a specific date.
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:date/override',
  requireAuth,
  [
    param('date').isISO8601().withMessage('date must be a valid ISO date (YYYY-MM-DD)'),
    body('managerOverride').isIn(['LOW', 'MEDIUM', 'HIGH']).withMessage('managerOverride must be LOW, MEDIUM, or HIGH'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { date } = req.params;
      const { managerOverride } = req.body;
      const dateObj = new Date(`${date}T00:00:00.000Z`);

      const updated = await prisma.demandForecast.upsert({
        where: { date: dateObj },
        update: { managerOverride },
        create: {
          date: dateObj,
          predictedDemandLevel: managerOverride,
          managerOverride,
        },
      });

      res.json({ forecast: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
