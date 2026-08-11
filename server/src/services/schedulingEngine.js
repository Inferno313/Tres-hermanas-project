/**
 * Tres Hermanas — Smart Scheduling Engine (Feature 1)
 *
 * Pure function: no DB calls inside. All data is passed in.
 * Returns { shifts, gaps, warnings } — caller persists to DB.
 *
 * Performance target: <3 seconds for 30 employees.
 */

const { addDays } = require('date-fns');
const { SHIFT_WINDOWS, SHIFT_DURATION_HOURS, getMinStaffing } = require('../config/shiftConfig');

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate a full weekly schedule.
 *
 * @param {object} params
 * @param {Date}   params.weekStartDate  Monday midnight UTC
 * @param {Array}  params.employees      Active employees with .availability[]
 * @param {Array}  params.chemistryScores ChemistryScore rows from DB
 * @param {Array}  params.approvedTimeOff TimeOffRequest rows with status=APPROVED for this week
 * @param {string} params.scheduleId     ID of the pre-created Schedule row
 *
 * @returns {{ shifts: ShiftDraft[], gaps: CoverageGap[], warnings: ChemistryWarning[] }}
 */
function generateSchedule({ weekStartDate, employees, chemistryScores, approvedTimeOff, scheduleId }) {
  const riskMap       = buildRiskMap(chemistryScores);
  const timeOffSet    = buildTimeOffSet(approvedTimeOff);
  const weeklyHours   = buildHoursTracker(employees);

  const shifts   = [];
  const gaps     = [];
  const warnings = [];

  // Iterate each day of the week (0=Monday, 6=Sunday)
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date      = addDays(weekStartDate, dayOffset);
    const dateStr   = date.toISOString().slice(0, 10);
    // Derive day-of-week from offset (0=Mon→1, ..., 5=Sat→6, 6=Sun→0)
    // Avoids timezone-dependent date.getDay() on UTC midnight dates.
    const dayOfWeek = (dayOffset + 1) % 7; // JS: 0=Sun,1=Mon,...,6=Sat

    for (const shiftWindow of SHIFT_WINDOWS) {
      const minStaff = getMinStaffing(dayOffset, shiftWindow.key);
      const duration = SHIFT_DURATION_HOURS[shiftWindow.key];

      // Find eligible employees for this shift
      const eligible = employees.filter((emp) =>
        emp.isActive &&
        isAvailableForShift(emp, dayOfWeek, shiftWindow) &&
        !hasApprovedTimeOff(emp.id, dateStr, timeOffSet) &&
        weeklyHours[emp.id] + duration <= emp.maxWeeklyHours
      );

      const assignedThisShift = [];

      // Fill SERVER slots
      const serverPool = eligible
        .filter((e) => e.role === 'SERVER')
        .sort((a, b) => weeklyHours[a.id] - weeklyHours[b.id]); // least-loaded first

      fillSlots({
        pool: serverPool,
        role: 'SERVER',
        count: minStaff.SERVER,
        assigned: assignedThisShift,
        riskMap,
        weeklyHours,
        duration,
        date,
        shiftWindow,
        scheduleId,
        gaps,
        shifts,
        warnings,
      });

      // Fill BUSSER slots
      const busserPool = eligible
        .filter((e) => e.role === 'BUSSER')
        .sort((a, b) => weeklyHours[a.id] - weeklyHours[b.id]);

      fillSlots({
        pool: busserPool,
        role: 'BUSSER',
        count: minStaff.BUSSER,
        assigned: assignedThisShift,
        riskMap,
        weeklyHours,
        duration,
        date,
        shiftWindow,
        scheduleId,
        gaps,
        shifts,
        warnings,
      });
    }
  }

  return { shifts, gaps, warnings };
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Attempt to fill `count` slots of a given role.
 * Pushes to `shifts` and `assignedThisShift`; records gaps when pool is insufficient.
 */
function fillSlots({ pool, role, count, assigned, riskMap, weeklyHours, duration, date, shiftWindow, scheduleId, gaps, shifts, warnings }) {
  const remaining = [...pool];

  for (let i = 0; i < count; i++) {
    const candidate = pickBestCandidate(remaining, assigned, riskMap);

    if (!candidate) {
      gaps.push({
        date:      date.toISOString().slice(0, 10),
        shiftKey:  shiftWindow.key,
        startTime: shiftWindow.startTime,
        endTime:   shiftWindow.endTime,
        role,
        missingCount: count - i,
      });
      break; // no point continuing for this role in this slot
    }

    // Check for RED pair conflicts with already-assigned employees
    for (const alreadyAssigned of assigned) {
      const risk = getPairRisk(riskMap, candidate.id, alreadyAssigned.employeeId);
      if (risk === 'RED') {
        warnings.push({
          date:      date.toISOString().slice(0, 10),
          shiftKey:  shiftWindow.key,
          employeeAId: candidate.id,
          employeeAName: candidate.name,
          employeeBId: alreadyAssigned.employeeId,
          employeeBName: alreadyAssigned.employeeName,
          riskLevel: 'RED',
        });
      }
    }

    const shiftDraft = {
      scheduleId,
      employeeId:   candidate.id,
      employeeName: candidate.name, // convenience for warnings/caller
      date,
      startTime: shiftWindow.startTime,
      endTime:   shiftWindow.endTime,
      role,
    };

    assigned.push(shiftDraft);
    shifts.push(shiftDraft);
    weeklyHours[candidate.id] += duration;

    // Remove from pool so candidate isn't double-assigned in same slot
    const idx = remaining.findIndex((e) => e.id === candidate.id);
    if (idx !== -1) remaining.splice(idx, 1);
  }
}

/**
 * Pick the best candidate from the pool:
 * 1. Prefer employees with no RED pairs with already-assigned employees
 * 2. Fall back to first available if no conflict-free candidate exists
 */
function pickBestCandidate(pool, assigned, riskMap) {
  if (pool.length === 0) return null;

  const assignedIds = assigned.map((s) => s.employeeId);

  // Try to find someone with no RED conflicts
  for (const candidate of pool) {
    const hasRedConflict = assignedIds.some(
      (id) => getPairRisk(riskMap, candidate.id, id) === 'RED'
    );
    if (!hasRedConflict) return candidate;
  }

  // Fall back — return first even with RED conflict (warning is emitted by caller)
  return pool[0];
}

/**
 * Check if an employee is available for a given shift window on a given JS day-of-week.
 * availability[].dayOfWeek uses JS convention: 0=Sun, 1=Mon, ..., 6=Sat
 * Availability "covers" a shift if:  avail.startTime <= shift.startTime && avail.endTime >= shift.endTime
 */
function isAvailableForShift(employee, dayOfWeek, shiftWindow) {
  const avail = (employee.availability || []).find((a) => a.dayOfWeek === dayOfWeek);
  if (!avail) return false;
  return avail.startTime <= shiftWindow.startTime && avail.endTime >= shiftWindow.endTime;
}

/**
 * Build a Map<"idA-idB", RiskLevel> from chemistry score rows.
 * Key is always sorted (lower id first) to normalize direction.
 */
function buildRiskMap(chemistryScores) {
  const map = new Map();
  for (const score of chemistryScores) {
    const key = normalizeKey(score.employeeAId, score.employeeBId);
    map.set(key, score.riskLevel);
  }
  return map;
}

function getPairRisk(riskMap, idA, idB) {
  return riskMap.get(normalizeKey(idA, idB)) || 'GREEN';
}

function normalizeKey(idA, idB) {
  return idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`;
}

/**
 * Build a Set<"employeeId:yyyy-MM-dd"> from approved time-off rows for fast O(1) lookup.
 */
function buildTimeOffSet(approvedTimeOff) {
  const set = new Set();
  for (const req of approvedTimeOff) {
    const dateStr = new Date(req.date).toISOString().slice(0, 10);
    set.add(`${req.employeeId}:${dateStr}`);
  }
  return set;
}

function hasApprovedTimeOff(employeeId, dateStr, timeOffSet) {
  return timeOffSet.has(`${employeeId}:${dateStr}`);
}

/**
 * Initialize a weekly hours tracker from the employees array.
 * Starts at 0 — caller should optionally seed with pre-existing shifts if the
 * schedule already has some manual assignments.
 */
function buildHoursTracker(employees) {
  const tracker = {};
  for (const emp of employees) {
    tracker[emp.id] = 0;
  }
  return tracker;
}

module.exports = {
  generateSchedule,
  // Exported for unit testing
  buildRiskMap,
  getPairRisk,
  isAvailableForShift,
  buildTimeOffSet,
  hasApprovedTimeOff,
};
