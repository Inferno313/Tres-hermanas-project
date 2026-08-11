import type { Employee } from '../../lib/types';
import { RoleBadge } from '../common/RoleBadge';

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function EmployeeCard({ employee, onClick }: { employee: Employee; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-slate-300 hover:shadow"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-white">
        {initials(employee.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-slate-900">{employee.name}</span>
          <span
            className={`inline-block h-2 w-2 shrink-0 rounded-full ${
              employee.isActive ? 'bg-green-500' : 'bg-slate-300'
            }`}
            aria-label={employee.isActive ? 'Active' : 'Inactive'}
            title={employee.isActive ? 'Active' : 'Inactive'}
          />
        </span>
        <span className="mt-1 block">
          <RoleBadge role={employee.role} />
        </span>
      </span>
    </button>
  );
}

export default EmployeeCard;
