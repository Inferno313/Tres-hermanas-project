import type { ChemistryAlert } from '../../hooks/useDashboardPolling';
import ChemistryBadge from '../common/ChemistryBadge';

interface Props {
  alerts: ChemistryAlert[];
}

export function ChemistryAlertsList({ alerts }: Props) {
  if (alerts.length === 0) {
    return <p className="text-sm text-slate-500">No chemistry risk alerts on the current schedule.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {alerts.map((a, i) => (
        <li
          key={`${a.shiftId}-${i}`}
          className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm"
        >
          <span className="text-slate-800">
            {a.employeeA} + {a.employeeB} —{' '}
            {new Date(`${a.date}T00:00:00Z`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })}
          </span>
          <ChemistryBadge riskLevel={a.riskLevel} />
        </li>
      ))}
    </ul>
  );
}

export default ChemistryAlertsList;
