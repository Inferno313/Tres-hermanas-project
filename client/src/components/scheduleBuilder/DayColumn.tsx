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
    <div className="flex min-w-[160px] flex-1 flex-col gap-2 border-r border-slate-200 px-2 py-3 last:border-r-0">
      <div className="flex flex-col items-center gap-1 pb-2 text-center">
        <span className="text-sm font-semibold text-slate-800">{dayLabel}</span>
        <span className="text-xs text-slate-500">{dateLabel}</span>
        {demandLevel && <DemandBadge level={demandLevel} />}
      </div>

      {SHIFT_WINDOWS.map((window) => {
        const windowShifts = shifts
          .filter((s) => s.startTime === window.startTime && s.endTime === window.endTime)
          .filter((s) => roleFilter === 'ALL' || s.role === roleFilter)
          .sort((a, b) => (a.role === b.role ? 0 : a.role === 'SERVER' ? -1 : 1));

        if (windowShifts.length === 0) return null;

        return (
          <div key={window.key} className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              {window.label}
            </span>
            <div className="flex flex-col gap-1">
              {windowShifts.map((shift) => (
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
          </div>
        );
      })}
    </div>
  );
}

export default DayColumn;
