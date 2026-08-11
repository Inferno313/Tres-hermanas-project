/**
 * Operations Dashboard routes (Feature 8) — aggregated, read-mostly views for
 * the manager's home screen: today's staffing, open items needing attention,
 * and the week's demand forecast.
 */
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const { requireAuth } = require('../middleware/auth');
const { getDemandForDate } = require('../services/demandForecastService');
const { getCached, setCached } = require('../config/redis');

const router = express.Router();
const prisma = new PrismaClient();

const TODAY_CACHE_TTL_SECONDS = 5 * 60; // 5 minutes, per design-ops-dashboard.md

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysISO(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Pick the schedule to surface on the dashboard: the PUBLISHED schedule
 * covering today, else the most recently published one, else a schedule
 * (published or draft) covering today, else the newest schedule overall.
 */
async function getCurrentSchedule() {
  const schedules = await prisma.schedule.findMany({
    where: { deletedAt: null },
    include: {
      shifts: {
        where: { deletedAt: null },
        include: { employee: { select: { id: true, name: true, role: true } } },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      },
    },
    orderBy: { weekStartDate: 'desc' },
  });

  if (schedules.length === 0) return null;

  const today = todayISO();
  const coversToday = (s) => {
    const start = s.weekStartDate.toISOString().slice(0, 10);
    const end = addDaysISO(start, 6);
    return today >= start && today <= end;
  };

  return (
    schedules.find((s) => s.status === 'PUBLISHED' && coversToday(s)) ||
    schedules.find((s) => s.status === 'PUBLISHED') ||
    schedules.find((s) => coversToday(s)) ||
    schedules[0]
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/dashboard/today
// ─────────────────────────────────────────────────────────────────────────────
router.get('/today', requireAuth, async (req, res, next) => {
  try {
    const date = todayISO();
    const cacheKey = `dashboard:today:${date}`;
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    const schedule = await getCurrentSchedule();
    const shifts = (schedule?.shifts || [])
      .filter((s) => s.date.toISOString().slice(0, 10) === date)
      .map((s) => ({
        employeeId: s.employeeId,
        employeeName: s.employee?.name ?? null,
        role: s.role,
        startTime: s.startTime,
        endTime: s.endTime,
      }));

    // Best-effort — demand forecast may be unavailable (no DB/network), never
    // fail the whole dashboard because of it.
    let demand = null;
    try {
      demand = await getDemandForDate(date);
    } catch (err) {
      console.error(`[dashboard] getDemandForDate failed: ${err.message}`);
    }

    const payload = {
      date,
      shifts,
      demandLevel: demand?.predictedDemandLevel ?? null,
      topEventName: demand?.eventSource ?? null,
    };

    await setCached(cacheKey, payload, TODAY_CACHE_TTL_SECONDS);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/dashboard/alerts
// ─────────────────────────────────────────────────────────────────────────────
router.get('/alerts', requireAuth, async (req, res, next) => {
  try {
    const schedule = await getCurrentSchedule();
    const shifts = schedule?.shifts || [];

    const openShifts = shifts
      .filter((s) => !s.employeeId)
      .map((s) => ({
        shiftId: s.id,
        date: s.date.toISOString().slice(0, 10),
        role: s.role,
        startTime: s.startTime,
        endTime: s.endTime,
      }));

    const pendingTimeOffRows = await prisma.timeOffRequest.findMany({
      where: { status: 'PENDING' },
      include: { employee: { select: { id: true, name: true } } },
      orderBy: { date: 'asc' },
    });
    const pendingTimeOff = pendingTimeOffRows.map((r) => ({
      requestId: r.id,
      employeeId: r.employeeId,
      employeeName: r.employee?.name ?? 'Unknown',
      date: r.date.toISOString().slice(0, 10),
      reason: r.reason,
    }));

    // RED-pair co-assignment scan: group this schedule's assigned shifts by
    // exact (date, startTime, endTime) slot, then flag any pair within a slot
    // whose chemistry score is RED. Pairs may be stored in either id order.
    const chemistryAlerts = [];
    const assignedShifts = shifts.filter((s) => s.employeeId);
    if (assignedShifts.length > 1) {
      const redScores = await prisma.chemistryScore.findMany({ where: { riskLevel: 'RED' } });
      if (redScores.length > 0) {
        const redPairKeys = new Set(
          redScores.map((s) => (s.employeeAId < s.employeeBId
            ? `${s.employeeAId}-${s.employeeBId}`
            : `${s.employeeBId}-${s.employeeAId}`))
        );
        const isRedPair = (idA, idB) => {
          const key = idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`;
          return redPairKeys.has(key);
        };

        const bySlot = new Map();
        for (const s of assignedShifts) {
          const slotKey = `${s.date.toISOString().slice(0, 10)}|${s.startTime}|${s.endTime}`;
          if (!bySlot.has(slotKey)) bySlot.set(slotKey, []);
          bySlot.get(slotKey).push(s);
        }

        for (const slotShifts of bySlot.values()) {
          for (let i = 0; i < slotShifts.length; i++) {
            for (let j = i + 1; j < slotShifts.length; j++) {
              const a = slotShifts[i];
              const b = slotShifts[j];
              if (isRedPair(a.employeeId, b.employeeId)) {
                chemistryAlerts.push({
                  shiftId: a.id,
                  date: a.date.toISOString().slice(0, 10),
                  employeeA: a.employee?.name ?? a.employeeId,
                  employeeB: b.employee?.name ?? b.employeeId,
                  riskLevel: 'RED',
                });
              }
            }
          }
        }
      }
    }

    const pendingSwapRows = await prisma.shiftSwapRequest.findMany({
      where: { status: 'CLAIMED' },
      include: {
        requestedBy: { select: { id: true, name: true } },
        claimedBy: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    const pendingSwaps = pendingSwapRows.map((s) => ({
      swapId: s.id,
      shiftId: s.shiftId,
      originalEmployee: s.requestedBy?.name ?? 'Unknown',
      claimingEmployee: s.claimedBy?.name ?? 'Unknown',
    }));

    res.json({ openShifts, pendingTimeOff, chemistryAlerts, pendingSwaps });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/dashboard/week-forecast
// Passthrough to the demand forecasting service for the next 7 days.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/week-forecast', requireAuth, async (req, res, next) => {
  try {
    const start = todayISO();
    const dates = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
    const forecasts = await Promise.all(dates.map((d) => getDemandForDate(d)));
    res.json({ forecasts });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
