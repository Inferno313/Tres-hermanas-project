import type { TodayShift } from '../../hooks/useDashboardPolling';
import RoleBadge from '../common/RoleBadge';

interface Props {
  shifts: TodayShift[];
}

function StaffGroup({ label, group }: { label: string; group: TodayShift[] }) {
  return (
    <div className="min-w-[220px] flex-1">
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</h3>
      {group.length === 0 ? (
        <p className="text-sm text-slate-400">None scheduled.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {group.map((s, i) => (
            <li
              key={`${s.employeeId ?? 'open'}-${s.startTime}-${i}`}
              className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
            >
              <span className="font-medium text-slate-800">{s.employeeName ?? 'Unassigned'}</span>
              <span className="text-xs text-slate-500">
                {s.startTime}–{s.endTime}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Today's shifts grouped by role. Mobile (< sm) renders a horizontal
 * scroll chip strip instead of the two-column grouped layout.
 */
export function TodayStaffGrid({ shifts }: Props) {
  if (shifts.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
        No shifts scheduled for today. Generate a schedule to get started.
      </p>
    );
  }

  const servers = shifts.filter((s) => s.role === 'SERVER');
  const bussers = shifts.filter((s) => s.role === 'BUSSER');

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1 sm:hidden" role="list" aria-label="Today's staff">
        {shifts.map((s, i) => (
          <div
            key={`${s.employeeId ?? 'open'}-${i}`}
            role="listitem"
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs"
          >
            <RoleBadge role={s.role} />
            <span className="font-medium text-slate-800">{s.employeeName ?? 'Unassigned'}</span>
            <span className="text-slate-400">{s.startTime}</span>
          </div>
        ))}
      </div>

      <div className="hidden gap-6 sm:flex">
        <StaffGroup label="Servers" group={servers} />
        <StaffGroup label="Bussers" group={bussers} />
      </div>
    </div>
  );
}

export default TodayStaffGrid;
