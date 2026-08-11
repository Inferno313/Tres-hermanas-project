// Mirrors server/src/config/shiftConfig.js SHIFT_WINDOWS — kept in sync manually
// since the client can't import server code. Do not diverge from that file.

export interface ShiftWindow {
  key: 'LUNCH' | 'DINNER';
  label: string;
  startTime: string;
  endTime: string;
}

export const SHIFT_WINDOWS: ShiftWindow[] = [
  { key: 'LUNCH', label: 'Lunch', startTime: '10:00', endTime: '15:00' },
  { key: 'DINNER', label: 'Dinner', startTime: '16:00', endTime: '22:00' },
];

export const WEEK_DAYS = [
  { offset: 0, label: 'Mon' },
  { offset: 1, label: 'Tue' },
  { offset: 2, label: 'Wed' },
  { offset: 3, label: 'Thu' },
  { offset: 4, label: 'Fri' },
  { offset: 5, label: 'Sat' },
  { offset: 6, label: 'Sun' },
] as const;

export function shiftWindowForTimes(startTime: string, endTime: string): ShiftWindow {
  return (
    SHIFT_WINDOWS.find((w) => w.startTime === startTime && w.endTime === endTime) ??
    SHIFT_WINDOWS[0]
  );
}
