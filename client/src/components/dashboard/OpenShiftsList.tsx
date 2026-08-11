import type { OpenShift } from '../../hooks/useDashboardPolling';
import RoleBadge from '../common/RoleBadge';

interface Props {
  shifts: OpenShift[];
}

export function OpenShiftsList({ shifts }: Props) {
  if (shifts.length === 0) {
    return <p className="text-sm text-slate-500">No open shifts — every slot is covered.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {shifts.map((s) => (
        <li
          key={s.shiftId}
          className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <div className="flex items-center gap-2">
            <RoleBadge role={s.role} />
            <span className="text-slate-700">
              {new Date(`${s.date}T00:00:00Z`).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              })}
            </span>
          </div>
          <span className="text-xs text-slate-500">
            {s.startTime}–{s.endTime}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default OpenShiftsList;
