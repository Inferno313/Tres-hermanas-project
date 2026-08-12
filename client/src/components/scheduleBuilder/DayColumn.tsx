import { format, parseISO } from 'date-fns';
import type { DemandLevel, RiskLevel, Role, Shift } from '../../lib/types';
import DemandBadge from '../common/DemandBadge';
import ShiftSlot from './ShiftSlot';
import { SHIFT_WINDOWS } from './shiftWindows';

interface DayColumnProps {
  date: string; // ISO date "yyyy-MM-dd"
  shifts: Shift[]; // all shifts for this date
  roleFilter: Role | 'ALL';
  demandLevel?: DemandLevel;
  getChemistryRisk: (shift: Shift, othersInSlot: Shift[]) => RiskLevel | null;
  onMoveClick?: (shift: Shift) => void;
}

export function DayColumn({
  date,
  shifts,
  roleFilter,
  demandLevel,
  getChemistryRisk,
  onMoveClick,
}: DayColumnProps) {
  const dayLabel = format(parseISO(date), 'EEE');
  const dateLabel = format(parseISO(date), 'MMM d');

  return (
    <div className="flex min-w-[210px] flex-1 flex-col gap-2 border-r border-slate-200 px-2 py-3 last:border-r-0">
      <div className="flex flex-col items-center gap-1 pb-1 text-center">
        <span className="text-sm font-semibold text-slate-800">{dayLabel}</span>
        <span className="text-xs text-slate-500">{dateLabel}</span>
        {demandLevel && <DemandBadge level={demandLevel} />}
      </div>

      {/* Every shift window (Lunch, Dinner) renders as its own box in the same
          fixed layout: servers side by side on top, bussers side by side
          below. Repeating this one box format per window is what keeps a
          full day (and the whole week) readable on one page without having
          to scroll down through a long vertical list per day. */}
      {SHIFT_WINDOWS.map((window) => {
        const windowShifts = shifts
          .filter((s) => s.startTime === window.startTime && s.endTime === window.endTime)
          .filter((s) => roleFilter === 'ALL' || s.role === roleFilter);

        if (windowShifts.length === 0) return null;

        const servers = windowShifts.filter((s) => s.role === 'SERVER');
        const bussers = windowShifts.filter((s) => s.role === 'BUSSER');

        return (
          <div key={window.key} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              {window.label}
            </span>

            {servers.length > 0 && (
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                {servers.map((shift) => (
                  <ShiftSlot
                    key={shift.id}
                    shift={shift}
                    chemistryRisk={getChemistryRisk(
                      shift,
                      windowShifts.filter((s) => s.id !== shift.id)
                    )}
                    onMoveClick={onMoveClick}
                  />
                ))}
              </div>
            )}

            {bussers.length > 0 && (
              <div
                className={`grid grid-cols-2 gap-1 ${
                  servers.length > 0 ? 'mt-1.5 border-t border-slate-200 pt-1.5' : 'mt-1.5'
                }`}
              >
                {bussers.map((shift) => (
                  <ShiftSlot
                    key={shift.id}
                    shift={shift}
                    chemistryRisk={getChemistryRisk(
                      shift,
                      windowShifts.filter((s) => s.id !== shift.id)
                    )}
                    onMoveClick={onMoveClick}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default DayColumn;
