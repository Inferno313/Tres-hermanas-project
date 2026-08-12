import { useMemo, useState } from 'react';
import type { Employee, Role } from '../../lib/types';

type RoleFilter = 'ALL' | Role;

interface Props {
  employees: Employee[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  disabled?: boolean;
}

export function RecipientPicker({ employees, selected, onChange, disabled = false }: Props) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');

  const filtered = useMemo(() => {
    return employees.filter((emp) => {
      if (roleFilter !== 'ALL' && emp.role !== roleFilter) return false;
      if (search && !emp.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [employees, roleFilter, search]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((emp) => selected.has(emp.id));

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  }

  function toggleAllFiltered() {
    const next = new Set(selected);
    if (allFilteredSelected) {
      filtered.forEach((emp) => next.delete(emp.id));
    } else {
      filtered.forEach((emp) => next.add(emp.id));
    }
    onChange(next);
  }

  return (
    <fieldset disabled={disabled} className={disabled ? 'opacity-50' : ''}>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-xs"
        />
        <div className="flex gap-1">
          {(['ALL', 'SERVER', 'BUSSER'] as RoleFilter[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                roleFilter === r ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {r === 'ALL' ? 'All' : r === 'SERVER' ? 'Servers' : 'Bussers'}
            </button>
          ))}
        </div>
      </div>

      <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
        Select all filtered ({filtered.length})
      </label>

      <div className="max-h-64 overflow-y-auto rounded-md border border-slate-200">
        {filtered.length === 0 && <p className="p-3 text-sm text-slate-500">No employees match your filters.</p>}
        {filtered.map((emp) => (
          <label
            key={emp.id}
            className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-sm last:border-b-0 hover:bg-slate-50"
          >
            <input type="checkbox" checked={selected.has(emp.id)} onChange={() => toggle(emp.id)} />
            <span className="font-medium text-slate-800">{emp.name}</span>
            {!emp.phone && <span className="text-xs text-slate-400">(no phone on file)</span>}
          </label>
        ))}
      </div>

      <p className="mt-2 text-xs text-slate-500">{selected.size} recipient(s) selected</p>
    </fieldset>
  );
}

export default RecipientPicker;
