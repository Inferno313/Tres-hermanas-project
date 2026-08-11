/**
 * Tres Hermanas — Demand Forecasting & Foot Traffic Prediction (Feature 4)
 *
 * Combines PredictHQ + Ticketmaster event data with a weekend heuristic to
 * classify each date LOW/MEDIUM/HIGH. Results are cached in Redis (6h TTL)
 * and persisted to Postgres via Prisma for 12-month history/retention.
 *
 * Both external API calls fail soft (log + return []) so a missing key or
 * network outage degrades to the weekend heuristic rather than breaking the
 * request. Both Redis and Prisma writes are similarly best-effort.
 */

const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const { getCached, setCached } = require('../config/redis');
const { SHIFT_WINDOWS, getMinStaffing } = require('../config/shiftConfig');

const prisma = new PrismaClient();

const FORECAST_CACHE_TTL_SECONDS = 6 * 60 * 60; // 6 hours
const HIGH_DEMAND_STAFF_MULTIPLIER = 1.25; // default +25%, rounded up

// Combined expected-attendance thresholds used to classify a date.
const DEMAND_THRESHOLDS = {
  MEDIUM: 500,  // >= this many combined expected attendees => at least MEDIUM
  HIGH: 2000,   // >= this many => HIGH
};

// "Phantom attendance" added to weekend dates before classification, so
// Fri/Sat/Sun read as busier than weekdays even with zero known events —
// mirrors the scheduling engine's own weekend elevation in shiftConfig.js.
const WEEKEND_BASELINE_BOOST = 600;

function isWeekend(dateStr) {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
  return day === 0 || day === 5 || day === 6; // Sun, Fri, Sat
}

// ─────────────────────────────────────────────────────────────────────────────
// External API integrations — both fail soft
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch local events from PredictHQ for a date range.
 * @returns {Promise<Array<{date: string, eventName: string, expectedAttendance: number}>>}
 */
async function fetchPredictHQEvents(startDate, endDate) {
  const apiKey = process.env.PREDICTHQ_API_KEY;
  const lat = process.env.RESTAURANT_LAT;
  const lng = process.env.RESTAURANT_LNG;

  if (!apiKey || !lat || !lng) {
    console.warn('[demandForecast] PredictHQ not configured — skipping (missing PREDICTHQ_API_KEY/RESTAURANT_LAT/RESTAURANT_LNG)');
    return [];
  }

  try {
    const res = await axios.get('https://api.predicthq.com/v1/events/', {
      headers: { Authorization: `Bearer ${apiKey}` },
      params: {
        'active.gte': startDate,
        'active.lte': endDate,
        within: `10km@${lat},${lng}`,
        limit: 100,
      },
      timeout: 5000,
    });

    const results = res.data?.results || [];
    return results.map((event) => ({
      date: (event.start || '').slice(0, 10),
      eventName: event.title,
      expectedAttendance: event.phq_attendance || 0,
    }));
  } catch (err) {
    console.warn(`[demandForecast] PredictHQ fetch failed: ${err.message}`);
    return [];
  }
}

/**
 * Fetch venue events from the Ticketmaster Discovery API for a date range.
 * @returns {Promise<Array<{date: string, eventName: string, expectedAttendance: number}>>}
 */
async function fetchTicketmasterEvents(startDate, endDate) {
  const apiKey = process.env.TICKETMASTER_API_KEY;
  const lat = process.env.RESTAURANT_LAT;
  const lng = process.env.RESTAURANT_LNG;

  if (!apiKey || !lat || !lng) {
    console.warn('[demandForecast] Ticketmaster not configured — skipping (missing TICKETMASTER_API_KEY/RESTAURANT_LAT/RESTAURANT_LNG)');
    return [];
  }

  try {
    const res = await axios.get('https://app.ticketmaster.com/discovery/v2/events.json', {
      params: {
        apikey: apiKey,
        latlong: `${lat},${lng}`,
        radius: 10,
        unit: 'km',
        startDateTime: `${startDate}T00:00:00Z`,
        endDateTime: `${endDate}T23:59:59Z`,
        size: 100,
      },
      timeout: 5000,
    });

    const events = res.data?._embedded?.events || [];
    return events.map((event) => ({
      date: event.dates?.start?.localDate,
      eventName: event.name,
      // Ticketmaster doesn't expose expected attendance directly — use venue
      // capacity as a proxy when available, else a flat mid-size estimate.
      expectedAttendance: event._embedded?.venues?.[0]?.capacity || 300,
    }));
  } catch (err) {
    console.warn(`[demandForecast] Ticketmaster fetch failed: ${err.message}`);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Classification
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Classify a single date's total expected attendance into LOW/MEDIUM/HIGH.
 */
function classifyDemand(totalAttendance) {
  if (totalAttendance >= DEMAND_THRESHOLDS.HIGH) return 'HIGH';
  if (totalAttendance >= DEMAND_THRESHOLDS.MEDIUM) return 'MEDIUM';
  return 'LOW';
}

/**
 * Sum of configured minimum staffing (Server + Busser) across all shift
 * windows on a weekday — the baseline "normal day" staff count.
 */
function computeBaselineStaffCount() {
  return SHIFT_WINDOWS.reduce((sum, window) => {
    const min = getMinStaffing(0, window.key); // dayOffset 0 = weekday baseline
    return sum + min.SERVER + min.BUSSER;
  }, 0);
}

/**
 * Baseline staff count, bumped by HIGH_DEMAND_STAFF_MULTIPLIER (rounded up)
 * when the date is classified HIGH.
 */
function suggestedStaffCountFor(demandLevel) {
  const baseline = computeBaselineStaffCount();
  return demandLevel === 'HIGH' ? Math.ceil(baseline * HIGH_DEMAND_STAFF_MULTIPLIER) : baseline;
}

function enumerateDates(startDate, endDate) {
  const dates = [];
  let cursor = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
  }
  return dates;
}

/**
 * Combine PredictHQ + Ticketmaster events into a per-date forecast.
 *
 * If BOTH sources returned zero events across the entire range, that's
 * treated as "both external APIs are unavailable" (missing keys, network
 * failure, etc.) rather than "a genuinely quiet week" — in that case every
 * date falls back to the pure historical weekend heuristic from the PRD:
 * Fri/Sat/Sun = MEDIUM, Mon–Thu = LOW.
 *
 * @param {Array<{date, eventName, expectedAttendance}>} events combined PredictHQ + Ticketmaster events
 * @param {{startDate: string, endDate: string}} dateRange ISO date strings (YYYY-MM-DD)
 * @returns {Array<{date, predictedDemandLevel, eventSource, suggestedStaffCount}>}
 */
function mergeForecast(events, dateRange) {
  const dates = enumerateDates(dateRange.startDate, dateRange.endDate);
  const bothSourcesEmpty = events.length === 0;

  return dates.map((date) => {
    const eventsForDate = events.filter((e) => e.date === date);
    const totalAttendance = eventsForDate.reduce((sum, e) => sum + (e.expectedAttendance || 0), 0);
    const weekendBoost = isWeekend(date) ? WEEKEND_BASELINE_BOOST : 0;

    let predictedDemandLevel;
    let eventSource;

    if (bothSourcesEmpty) {
      predictedDemandLevel = isWeekend(date) ? 'MEDIUM' : 'LOW';
      eventSource = 'weekend-heuristic-fallback';
    } else {
      predictedDemandLevel = classifyDemand(totalAttendance + weekendBoost);
      eventSource = eventsForDate.map((e) => e.eventName).filter(Boolean).join(', ') || null;
    }

    return {
      date,
      predictedDemandLevel,
      eventSource,
      suggestedStaffCount: suggestedStaffCountFor(predictedDemandLevel),
    };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Persistence
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Persist a batch of forecast results: Redis (6h TTL, per-date key) + a
 * Postgres upsert into DemandForecast for history. Both writes are
 * best-effort — an outage on either must not break the caller's response.
 */
async function cacheForecast(forecasts) {
  for (const forecast of forecasts) {
    await setCached(`demand-forecast:${forecast.date}`, forecast, FORECAST_CACHE_TTL_SECONDS);

    try {
      await prisma.demandForecast.upsert({
        where: { date: new Date(`${forecast.date}T00:00:00.000Z`) },
        update: {
          predictedDemandLevel: forecast.predictedDemandLevel,
          eventSource: forecast.eventSource,
          suggestedStaffCount: forecast.suggestedStaffCount,
          fetchedAt: new Date(),
        },
        create: {
          date: new Date(`${forecast.date}T00:00:00.000Z`),
          predictedDemandLevel: forecast.predictedDemandLevel,
          eventSource: forecast.eventSource,
          suggestedStaffCount: forecast.suggestedStaffCount,
        },
      });
    } catch (err) {
      console.error(`[demandForecast] Failed to persist forecast for ${forecast.date}: ${err.message}`);
    }
  }
}

/**
 * Resolve a single date's demand level: Redis cache -> Postgres row -> fresh
 * compute (fetch + merge, then cache for next time).
 *
 * This is the integration point for anything that needs "how busy is this
 * day" — e.g. the scheduling engine (to elevate staffing) or the schedule
 * builder UI (to show a demand badge on a day column). Not yet called from
 * server/src/services/schedulingEngine.js; wiring that in is a follow-up.
 *
 * @param {string} date ISO date string "YYYY-MM-DD"
 * @returns {Promise<{date, predictedDemandLevel, eventSource, suggestedStaffCount}>}
 */
async function getDemandForDate(date) {
  const cacheKey = `demand-forecast:${date}`;
  const cached = await getCached(cacheKey);
  if (cached) return cached;

  try {
    const row = await prisma.demandForecast.findUnique({ where: { date: new Date(`${date}T00:00:00.000Z`) } });
    if (row) {
      const result = {
        date,
        predictedDemandLevel: row.managerOverride || row.predictedDemandLevel,
        eventSource: row.eventSource,
        suggestedStaffCount: row.suggestedStaffCount,
      };
      await setCached(cacheKey, result, FORECAST_CACHE_TTL_SECONDS);
      return result;
    }
  } catch (err) {
    console.error(`[demandForecast] DB lookup failed for ${date}: ${err.message}`);
  }

  const [hqEvents, tmEvents] = await Promise.all([
    fetchPredictHQEvents(date, date),
    fetchTicketmasterEvents(date, date),
  ]);
  const [forecast] = mergeForecast([...hqEvents, ...tmEvents], { startDate: date, endDate: date });
  await cacheForecast([forecast]);
  return forecast;
}

module.exports = {
  fetchPredictHQEvents,
  fetchTicketmasterEvents,
  mergeForecast,
  cacheForecast,
  getDemandForDate,
  classifyDemand,
  suggestedStaffCountFor,
  computeBaselineStaffCount,
  DEMAND_THRESHOLDS,
  WEEKEND_BASELINE_BOOST,
  HIGH_DEMAND_STAFF_MULTIPLIER,
  FORECAST_CACHE_TTL_SECONDS,
};
