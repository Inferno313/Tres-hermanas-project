import type { Role } from '../../lib/types';

const OPTIONS: { value: Role | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'SERVER', label: 'Servers' },
  { value: 'BUSSER', label: 'Bussers' },
];

interface RoleFilterProps {
  value: Role | 'ALL';
  onChange: (value: Role | 'ALL') => void;
}

export function RoleFilter({ value, onChange }: RoleFilterProps) {
  return (
    <div className="flex gap-1" role="group" aria-label="Filter shifts by role">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            value === opt.value
              ? 'bg-slate-900 text-white'
              : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default RoleFilter;
