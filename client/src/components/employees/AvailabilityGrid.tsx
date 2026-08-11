import { useState } from 'react';
import type { Availability } from '../../lib/types';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface AvailabilityWindow {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

interface Props {
  initial?: Availability[];
  onSave: (windows: AvailabilityWindow[]) => Promise<void> | void;
  saving?: boolean;
}

function toWindowMap(rows: Availability[] | undefined): Map<number, AvailabilityWindow> {
  const map = new Map<number, AvailabilityWindow>();
  (rows ?? []).forEach((row) => {
    map.set(row.dayOfWeek, { dayOfWeek: row.dayOfWeek, startTime: row.startTime, endTime: row.endTime });
  });
  return map;
}

/**
 * 7-day availability editor. Each day toggles Available/Unavailable; when
 * available, a start/end time range is shown. Saves the full week at once —
 * matches the schedule builder's grid visual language (bordered cells).
 */
export function AvailabilityGrid({ initial, onSave, saving = false }: Props) {
  const [windows, setWindows] = useState<Map<number, AvailabilityWindow>>(() => toWindowMap(initial));

  function toggleDay(day: number, available: boolean) {
    setWindows((prev) => {
      const next = new Map(prev);
      if (available) {
        next.set(day, { dayOfWeek: day, startTime: '10:00', endTime: '22:00' });
      } else {
        next.delete(day);
      }
      return next;
    });
  }

  function updateTime(day: number, field: 'startTime' | 'endTime', value: string) {
    setWindows((prev) => {
      const next = new Map(prev);
      const existing = next.get(day);
      if (existing) next.set(day, { ...existing, [field]: value });
      return next;
    });
  }

  function handleSave() {
    void onSave(Array.from(windows.values()).sort((a, b) => a.dayOfWeek - b.dayOfWeek));
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
        {DAY_LABELS.map((label, day) => {
          const window = windows.get(day);
          const available = Boolean(window);
          return (
            <div key={day} className="rounded-md border border-slate-200 p-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">{label}</span>
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  <input
                    type="checkbox"
                    checked={available}
                    onChange={(e) => toggleDay(day, e.target.checked)}
                    aria-label={`${label} available`}
                  />
                  Available
                </label>
              </div>
              {available && window ? (
                <div className="flex flex-col gap-1">
                  <input
                    type="time"
                    value={window.startTime}
                    onChange={(e) => updateTime(day, 'startTime', e.target.value)}
                    className="rounded border border-slate-300 px-1 py-0.5 text-xs"
                    aria-label={`${label} start time`}
                  />
                  <input
                    type="time"
                    value={window.endTime}
                    onChange={(e) => updateTime(day, 'endTime', e.target.value)}
                    className="rounded border border-slate-300 px-1 py-0.5 text-xs"
                    aria-label={`${label} end time`}
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-400">Unavailable</p>
              )}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save Availability'}
      </button>
    </div>
  );
}

export default AvailabilityGrid;
