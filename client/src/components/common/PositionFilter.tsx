import type { Role } from '../../lib/types';

export type PositionFilterValue = 'ALL' | Role;

const OPTIONS: { value: PositionFilterValue; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'SERVER', label: 'Servers' },
  { value: 'BUSSER', label: 'Bussers' },
];

export function PositionFilter({
  value,
  onChange,
}: {
  value: PositionFilterValue;
  onChange: (value: PositionFilterValue) => void;
}) {
  return (
    <div className="flex gap-1">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            value === opt.value ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default PositionFilter;
