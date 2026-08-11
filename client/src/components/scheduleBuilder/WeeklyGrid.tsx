import type { DemandLevel, RiskLevel, Role, Shift } from '../../lib/types';
import DayColumn from './DayColumn';

interface WeeklyGridProps {
  days: string[]; // 7 ISO dates, Mon..Sun
  shifts: Shift[];
  roleFilter: Role | 'ALL';
  demandByDate: Record<string, DemandLevel>;
  getChemistryRisk: (shift: Shift, othersInSlot: Shift[]) => RiskLevel | null;
}

// Desktop full-week view (hidden below sm breakpoint — ScheduleBuilder renders
// a day-accordion list instead at 375px per the mobile spec).
export function WeeklyGrid({ days, shifts, roleFilter, demandByDate, getChemistryRisk }: WeeklyGridProps) {
  return (
    <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white sm:flex">
      {days.map((date) => (
        <DayColumn
          key={date}
          date={date}
          shifts={shifts.filter((s) => s.date.slice(0, 10) === date)}
          roleFilter={roleFilter}
          demandLevel={demandByDate[date]}
          getChemistryRisk={getChemistryRisk}
        />
      ))}
    </div>
  );
}

export default WeeklyGrid;
