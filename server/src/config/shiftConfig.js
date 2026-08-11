/**
 * Default shift windows and minimum staffing rules.
 * Managers can override per-day in ShiftConfig table (future feature).
 *
 * dayOffset: 0=Monday ... 6=Sunday (relative to weekStartDate which is Monday)
 * isWeekend:  Saturday (5) and Sunday (6)
 */

const SHIFT_WINDOWS = [
  { key: 'LUNCH',  label: 'Lunch',  startTime: '10:00', endTime: '15:00' },
  { key: 'DINNER', label: 'Dinner', startTime: '16:00', endTime: '22:00' },
];

// Duration in hours for weekly-hours tracking
const SHIFT_DURATION_HOURS = {
  LUNCH:  5, // 10:00–15:00
  DINNER: 6, // 16:00–22:00
};

// Minimum staff counts per shift window per day type
const MIN_STAFFING = {
  weekday: {
    LUNCH:  { SERVER: 2, BUSSER: 1 },
    DINNER: { SERVER: 3, BUSSER: 2 },
  },
  weekend: {
    LUNCH:  { SERVER: 3, BUSSER: 2 },
    DINNER: { SERVER: 4, BUSSER: 3 },
  },
};

/**
 * Returns true if the given day offset (0=Mon, 5=Sat, 6=Sun) is a weekend.
 */
function isWeekendDay(dayOffset) {
  return dayOffset === 5 || dayOffset === 6;
}

/**
 * Returns the minimum staffing for a given day offset and shift window key.
 */
function getMinStaffing(dayOffset, shiftKey) {
  const type = isWeekendDay(dayOffset) ? 'weekend' : 'weekday';
  return MIN_STAFFING[type][shiftKey];
}

module.exports = { SHIFT_WINDOWS, SHIFT_DURATION_HOURS, MIN_STAFFING, isWeekendDay, getMinStaffing };
