import { useState } from 'react';
import { SHIFT_WINDOWS, WEEK_DAYS } from './shiftWindows';

type Counts = { SERVER: number; BUSSER: number };
type ConfigState = Record<string, Counts>; // key: `${dayOffset}-${windowKey}`

// Server defaults mirrored from server/src/config/shiftConfig.js MIN_STAFFING
// (weekday vs weekend), used only to seed the local editable state below.
const DEFAULTS: ConfigState = WEEK_DAYS.reduce((acc, day) => {
  const isWeekend = day.offset === 5 || day.offset === 6;
  for (const window of SHIFT_WINDOWS) {
    const key = `${day.offset}-${window.key}`;
    acc[key] = isWeekend
      ? window.key === 'LUNCH'
        ? { SERVER: 3, BUSSER: 2 }
        : { SERVER: 4, BUSSER: 3 }
      : window.key === 'LUNCH'
        ? { SERVER: 2, BUSSER: 1 }
        : { SERVER: 3, BUSSER: 2 };
  }
  return acc;
}, {} as ConfigState);

interface MinStaffingConfigProps {
  onClose?: () => void;
}

/**
 * Manager-facing settings panel for minimum SERVER/BUSSER counts per
 * day × shift window.
 *
 * NOT YET WIRED TO A BACKEND: server/src/config/shiftConfig.js is a static
 * file today, not a database-backed model (the PRD's design doc calls out an
 * *optional* ShiftConfig table that doesn't exist yet). This component holds
 * its values in local state only — "Save" is a no-op placeholder that shows
 * a confirmation instead of silently pretending to persist. Wiring this up
 * needs a schema migration + a GET/PUT endpoint before it can do anything real.
 */
export function MinStaffingConfig({ onClose }: MinStaffingConfigProps) {
  const [config, setConfig] = useState<ConfigState>(DEFAULTS);
  const [savedNotice, setSavedNotice] = useState(false);

  function updateCount(key: string, role: keyof Counts, value: number) {
    setConfig((prev) => ({ ...prev, [key]: { ...prev[key], [role]: Math.max(0, value) } }));
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Minimum Staffing</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close minimum staffing settings"
            className="text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        )}
      </div>

      <p className="mt-1 text-xs text-amber-700">
        Not yet saved to the server — this panel is local-only until a config endpoint exists.
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-left text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="py-1 pr-3 font-medium">Day</th>
              <th className="py-1 pr-3 font-medium">Window</th>
              <th className="py-1 pr-3 font-medium">Servers</th>
              <th className="py-1 pr-3 font-medium">Bussers</th>
            </tr>
          </thead>
          <tbody>
            {WEEK_DAYS.map((day) =>
              SHIFT_WINDOWS.map((window) => {
                const key = `${day.offset}-${window.key}`;
                const counts = config[key];
                return (
                  <tr key={key} className="border-t border-slate-100">
                    <td className="py-1 pr-3 text-slate-700">{day.label}</td>
                    <td className="py-1 pr-3 text-slate-700">{window.label}</td>
                    <td className="py-1 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={counts.SERVER}
                        aria-label={`Minimum servers, ${day.label} ${window.label}`}
                        onChange={(e) => updateCount(key, 'SERVER', Number(e.target.value))}
                        className="w-14 rounded border border-slate-300 px-1 py-0.5"
                      />
                    </td>
                    <td className="py-1 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={counts.BUSSER}
                        aria-label={`Minimum bussers, ${day.label} ${window.label}`}
                        onChange={(e) => updateCount(key, 'BUSSER', Number(e.target.value))}
                        className="w-14 rounded border border-slate-300 px-1 py-0.5"
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setSavedNotice(true);
            setTimeout(() => setSavedNotice(false), 2500);
          }}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Save (local only)
        </button>
        {savedNotice && (
          <span className="text-xs text-slate-500">
            Saved to this session only — no backend endpoint yet.
          </span>
        )}
      </div>
    </div>
  );
}

export default MinStaffingConfig;
