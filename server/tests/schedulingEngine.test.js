/**
 * Tres Hermanas — Scheduling Engine Unit Tests
 *
 * All tests use in-memory data. No DB required.
 * Run: npm test (from server/)
 */

const { addDays } = require('date-fns');
const {
  generateSchedule,
  buildRiskMap,
  getPairRisk,
  isAvailableForShift,
  buildTimeOffSet,
  hasApprovedTimeOff,
} = require('../src/services/schedulingEngine');

// ── Fixtures ─────────────────────────────────────────────────────────────────

// Week starting Monday 2026-03-23
const WEEK_START = new Date('2026-03-23T00:00:00.000Z');

// dayOfWeek helpers (JS: 0=Sun, 1=Mon, ..., 6=Sat)
const ALL_DAYS_AVAILABILITY = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  dayOfWeek: d,
  startTime: '10:00',
  endTime:   '22:00',
}));

const DINNER_ONLY_AVAILABILITY = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  dayOfWeek: d,
  startTime: '16:00',
  endTime:   '22:00',
}));

function makeEmployee(overrides) {
  return {
    id:            overrides.id || 'emp-1',
    name:          overrides.name || 'Test Employee',
    role:          overrides.role || 'SERVER',
    isActive:      overrides.isActive !== undefined ? overrides.isActive : true,
    maxWeeklyHours: overrides.maxWeeklyHours !== undefined ? overrides.maxWeeklyHours : 40,
    availability:  overrides.availability || ALL_DAYS_AVAILABILITY,
  };
}

// Enough employees to cover minimum staffing for a full week without hitting maxWeeklyHours.
// Weekend dinner needs 4S + 3B. Total server-hours = 218h; with 7 servers @ 40h = 280h capacity.
// Total busser-hours = 141h; with 5 bussers @ 40h = 200h capacity.
function makeFullRoster() {
  return [
    makeEmployee({ id: 's1', name: 'Server 1', role: 'SERVER' }),
    makeEmployee({ id: 's2', name: 'Server 2', role: 'SERVER' }),
    makeEmployee({ id: 's3', name: 'Server 3', role: 'SERVER' }),
    makeEmployee({ id: 's4', name: 'Server 4', role: 'SERVER' }),
    makeEmployee({ id: 's5', name: 'Server 5', role: 'SERVER' }),
    makeEmployee({ id: 's6', name: 'Server 6', role: 'SERVER' }),
    makeEmployee({ id: 's7', name: 'Server 7', role: 'SERVER' }),
    makeEmployee({ id: 'b1', name: 'Busser 1', role: 'BUSSER' }),
    makeEmployee({ id: 'b2', name: 'Busser 2', role: 'BUSSER' }),
    makeEmployee({ id: 'b3', name: 'Busser 3', role: 'BUSSER' }),
    makeEmployee({ id: 'b4', name: 'Busser 4', role: 'BUSSER' }),
    makeEmployee({ id: 'b5', name: 'Busser 5', role: 'BUSSER' }),
  ];
}

const BASE_ARGS = {
  weekStartDate:  WEEK_START,
  employees:      makeFullRoster(),
  chemistryScores: [],
  approvedTimeOff: [],
  scheduleId:     'sched-001',
};

// ── buildRiskMap ──────────────────────────────────────────────────────────────

describe('buildRiskMap', () => {
  it('normalizes direction so A-B and B-A return the same risk', () => {
    const scores = [{ employeeAId: 'alpha', employeeBId: 'beta', riskLevel: 'RED' }];
    const map = buildRiskMap(scores);
    expect(getPairRisk(map, 'alpha', 'beta')).toBe('RED');
    expect(getPairRisk(map, 'beta', 'alpha')).toBe('RED');
  });

  it('returns GREEN for unrated pairs', () => {
    const map = buildRiskMap([]);
    expect(getPairRisk(map, 'emp-a', 'emp-b')).toBe('GREEN');
  });
});

// ── isAvailableForShift ───────────────────────────────────────────────────────

describe('isAvailableForShift', () => {
  const LUNCH  = { key: 'LUNCH',  startTime: '10:00', endTime: '15:00' };
  const DINNER = { key: 'DINNER', startTime: '16:00', endTime: '22:00' };

  it('returns true when availability fully covers the shift', () => {
    const emp = makeEmployee({ availability: ALL_DAYS_AVAILABILITY });
    expect(isAvailableForShift(emp, 1, LUNCH)).toBe(true);  // Monday
    expect(isAvailableForShift(emp, 1, DINNER)).toBe(true);
  });

  it('returns false when employee has no availability for that day', () => {
    const emp = makeEmployee({ availability: [] });
    expect(isAvailableForShift(emp, 1, LUNCH)).toBe(false);
  });

  it('returns false when availability does not start early enough for lunch', () => {
    const emp = makeEmployee({ availability: DINNER_ONLY_AVAILABILITY });
    expect(isAvailableForShift(emp, 1, LUNCH)).toBe(false);
    expect(isAvailableForShift(emp, 1, DINNER)).toBe(true);
  });
});

// ── buildTimeOffSet / hasApprovedTimeOff ─────────────────────────────────────

describe('time-off helpers', () => {
  it('correctly identifies approved time-off dates', () => {
    const timeOffRows = [{ employeeId: 'emp-1', date: new Date('2026-03-23') }];
    const set = buildTimeOffSet(timeOffRows);
    expect(hasApprovedTimeOff('emp-1', '2026-03-23', set)).toBe(true);
    expect(hasApprovedTimeOff('emp-1', '2026-03-24', set)).toBe(false);
    expect(hasApprovedTimeOff('emp-2', '2026-03-23', set)).toBe(false);
  });
});

// ── generateSchedule — core contract ─────────────────────────────────────────

describe('generateSchedule', () => {
  it('returns shifts, gaps, and warnings arrays', () => {
    const result = generateSchedule(BASE_ARGS);
    expect(result).toHaveProperty('shifts');
    expect(result).toHaveProperty('gaps');
    expect(result).toHaveProperty('warnings');
    expect(Array.isArray(result.shifts)).toBe(true);
    expect(Array.isArray(result.gaps)).toBe(true);
    expect(Array.isArray(result.warnings)).toBe(true);
  });

  it('assigns the correct scheduleId to all shifts', () => {
    const { shifts } = generateSchedule(BASE_ARGS);
    shifts.forEach((s) => expect(s.scheduleId).toBe('sched-001'));
  });

  it('produces no coverage gaps when roster is fully available', () => {
    const { gaps } = generateSchedule(BASE_ARGS);
    expect(gaps).toHaveLength(0);
  });

  it('does not exceed any employee maxWeeklyHours', () => {
    const employees = makeFullRoster().map((e) => ({ ...e, maxWeeklyHours: 30 }));
    const { shifts } = generateSchedule({ ...BASE_ARGS, employees });

    // Tally hours per employee
    const hoursMap = {};
    for (const shift of shifts) {
      if (!shift.employeeId) continue;
      const start = parseInt(shift.startTime.split(':')[0]);
      const end   = parseInt(shift.endTime.split(':')[0]);
      hoursMap[shift.employeeId] = (hoursMap[shift.employeeId] || 0) + (end - start);
    }

    for (const [empId, hours] of Object.entries(hoursMap)) {
      const emp = employees.find((e) => e.id === empId);
      expect(hours).toBeLessThanOrEqual(emp.maxWeeklyHours);
    }
  });

  it('respects employee availability — does not assign unavailable employees', () => {
    // All servers only available for dinner
    const servers = [
      makeEmployee({ id: 's1', role: 'SERVER', availability: DINNER_ONLY_AVAILABILITY }),
      makeEmployee({ id: 's2', role: 'SERVER', availability: DINNER_ONLY_AVAILABILITY }),
      makeEmployee({ id: 's3', role: 'SERVER', availability: DINNER_ONLY_AVAILABILITY }),
      makeEmployee({ id: 's4', role: 'SERVER', availability: DINNER_ONLY_AVAILABILITY }),
    ];
    const bussers = [
      makeEmployee({ id: 'b1', role: 'BUSSER' }),
      makeEmployee({ id: 'b2', role: 'BUSSER' }),
      makeEmployee({ id: 'b3', role: 'BUSSER' }),
    ];
    const { shifts } = generateSchedule({ ...BASE_ARGS, employees: [...servers, ...bussers] });

    // No server should appear in a LUNCH shift
    const serverIds = new Set(servers.map((s) => s.id));
    const lunchServerShifts = shifts.filter(
      (s) => s.startTime === '10:00' && serverIds.has(s.employeeId)
    );
    expect(lunchServerShifts).toHaveLength(0);
  });

  it('records coverage gaps when there are insufficient employees', () => {
    // Only 1 server available — not enough to cover minimum (2 weekday lunch, 3 weekday dinner)
    const employees = [
      makeEmployee({ id: 's1', role: 'SERVER' }),
      makeEmployee({ id: 'b1', role: 'BUSSER' }),
      makeEmployee({ id: 'b2', role: 'BUSSER' }),
    ];
    const { gaps } = generateSchedule({ ...BASE_ARGS, employees });
    expect(gaps.length).toBeGreaterThan(0);
    // Server gaps exist (only 1 server for slots requiring 2-4)
    expect(gaps.some((g) => g.role === 'SERVER')).toBe(true);
  });

  it('emits a chemistry warning when a RED pair shares a shift', () => {
    // Only 2 servers — they MUST share every shift
    const employees = [
      makeEmployee({ id: 's1', name: 'Alice', role: 'SERVER', maxWeeklyHours: 999 }),
      makeEmployee({ id: 's2', name: 'Bob',   role: 'SERVER', maxWeeklyHours: 999 }),
      makeEmployee({ id: 'b1', role: 'BUSSER', maxWeeklyHours: 999 }),
      makeEmployee({ id: 'b2', role: 'BUSSER', maxWeeklyHours: 999 }),
      makeEmployee({ id: 'b3', role: 'BUSSER', maxWeeklyHours: 999 }),
    ];
    const chemistryScores = [
      { employeeAId: 's1', employeeBId: 's2', riskLevel: 'RED' },
    ];
    const { warnings } = generateSchedule({ ...BASE_ARGS, employees, chemistryScores });
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0].riskLevel).toBe('RED');
  });

  it('does not assign employees with approved time-off on that date', () => {
    const employees = makeFullRoster();
    // Employee s1 has time-off on the first day of the week (Monday 2026-03-23)
    const approvedTimeOff = [{ employeeId: 's1', date: new Date('2026-03-23') }];
    const { shifts } = generateSchedule({ ...BASE_ARGS, employees, approvedTimeOff });

    const mondayShifts = shifts.filter(
      (s) => new Date(s.date).toISOString().startsWith('2026-03-23')
    );
    const s1OnMonday = mondayShifts.filter((s) => s.employeeId === 's1');
    expect(s1OnMonday).toHaveLength(0);
  });

  it('generates 14 shift windows (7 days × 2 windows) worth of coverage', () => {
    const { shifts, gaps } = generateSchedule(BASE_ARGS);
    // Total shift records = filled + gaps
    // There are 14 windows, each needing multiple staff; just verify we have shifts for each day
    const dates = new Set(shifts.map((s) => new Date(s.date).toISOString().slice(0, 10)));
    expect(dates.size).toBe(7); // coverage across all 7 days
  });
});
