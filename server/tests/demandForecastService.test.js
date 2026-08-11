/**
 * Tres Hermanas — Demand Forecasting Unit Tests
 *
 * Pure-logic only: classifyDemand, mergeForecast, suggestedStaffCountFor.
 * No network calls, no DB — cacheForecast/getDemandForDate touch Prisma/Redis
 * and are intentionally not covered here.
 */

const {
  classifyDemand,
  mergeForecast,
  suggestedStaffCountFor,
  computeBaselineStaffCount,
  DEMAND_THRESHOLDS,
  HIGH_DEMAND_STAFF_MULTIPLIER,
} = require('../src/services/demandForecastService');

describe('classifyDemand', () => {
  test('below MEDIUM threshold is LOW', () => {
    expect(classifyDemand(0)).toBe('LOW');
    expect(classifyDemand(DEMAND_THRESHOLDS.MEDIUM - 1)).toBe('LOW');
  });

  test('at or above MEDIUM threshold but below HIGH is MEDIUM', () => {
    expect(classifyDemand(DEMAND_THRESHOLDS.MEDIUM)).toBe('MEDIUM');
    expect(classifyDemand(DEMAND_THRESHOLDS.HIGH - 1)).toBe('MEDIUM');
  });

  test('at or above HIGH threshold is HIGH', () => {
    expect(classifyDemand(DEMAND_THRESHOLDS.HIGH)).toBe('HIGH');
    expect(classifyDemand(DEMAND_THRESHOLDS.HIGH + 5000)).toBe('HIGH');
  });
});

describe('mergeForecast — weekend heuristic fallback', () => {
  // 2026-03-23 is a Monday; range covers a full week Mon..Sun.
  const dateRange = { startDate: '2026-03-23', endDate: '2026-03-29' };

  test('falls back to weekend heuristic when both event sources are empty', () => {
    const results = mergeForecast([], dateRange);

    expect(results).toHaveLength(7);
    for (const day of results) {
      expect(day.eventSource).toBe('weekend-heuristic-fallback');
    }

    const byDate = Object.fromEntries(results.map((r) => [r.date, r.predictedDemandLevel]));
    // Mon-Thu (23-26) = LOW, Fri-Sun (27-29) = MEDIUM
    expect(byDate['2026-03-23']).toBe('LOW'); // Mon
    expect(byDate['2026-03-24']).toBe('LOW'); // Tue
    expect(byDate['2026-03-25']).toBe('LOW'); // Wed
    expect(byDate['2026-03-26']).toBe('LOW'); // Thu
    expect(byDate['2026-03-27']).toBe('MEDIUM'); // Fri
    expect(byDate['2026-03-28']).toBe('MEDIUM'); // Sat
    expect(byDate['2026-03-29']).toBe('MEDIUM'); // Sun
  });

  test('does not use the fallback label once real events are present', () => {
    const events = [{ date: '2026-03-24', eventName: 'UC Davis Graduation', expectedAttendance: 5000 }];
    const results = mergeForecast(events, dateRange);
    const tuesday = results.find((r) => r.date === '2026-03-24');

    expect(tuesday.eventSource).not.toBe('weekend-heuristic-fallback');
    expect(tuesday.eventSource).toContain('UC Davis Graduation');
    expect(tuesday.predictedDemandLevel).toBe('HIGH');
  });

  test('a single low-attendance event does not spuriously trigger the fallback for other days', () => {
    const events = [{ date: '2026-03-23', eventName: 'Small local meetup', expectedAttendance: 10 }];
    const results = mergeForecast(events, dateRange);
    const wednesday = results.find((r) => r.date === '2026-03-25');

    // bothSourcesEmpty is false (events.length > 0), so Wednesday is scored
    // on its own (zero) attendance, not routed through the weekend fallback.
    expect(wednesday.eventSource).not.toBe('weekend-heuristic-fallback');
    expect(wednesday.predictedDemandLevel).toBe('LOW');
  });
});

describe('suggestedStaffCountFor', () => {
  test('HIGH demand applies the configured multiplier, rounded up, over the baseline', () => {
    const baseline = computeBaselineStaffCount();
    const expected = Math.ceil(baseline * HIGH_DEMAND_STAFF_MULTIPLIER);
    expect(suggestedStaffCountFor('HIGH')).toBe(expected);
    expect(suggestedStaffCountFor('HIGH')).toBeGreaterThan(baseline);
  });

  test('LOW/MEDIUM demand uses the baseline staff count unmodified', () => {
    const baseline = computeBaselineStaffCount();
    expect(suggestedStaffCountFor('LOW')).toBe(baseline);
    expect(suggestedStaffCountFor('MEDIUM')).toBe(baseline);
  });
});
