import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { Employee } from '../../lib/types';
import { PositionFilter, type PositionFilterValue } from '../common/PositionFilter';
import { EmployeeCard } from '../employees/EmployeeCard';

export function ChemistryRoster({ onSelect }: { onSelect: (employee: Employee) => void }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<PositionFilterValue>('ALL');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params: Record<string, string> = {};
    if (roleFilter !== 'ALL') params.role = roleFilter;
    if (search) params.search = search;

    api
      .get('/employees', { params })
      .then(({ data }) => {
        if (!cancelled) setEmployees(data.employees);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [roleFilter, search]);

  const emptyState = useMemo(() => {
    if (loading) return null;
    if (employees.length > 0) return null;
    return search || roleFilter !== 'ALL'
      ? 'No employees match your filters.'
      : 'No employees yet. Add employees in the Employee Directory to start scoring pairs.';
  }, [loading, employees.length, search, roleFilter]);

  return (
    <div className="p-4 sm:p-6">
      <h1 className="text-lg font-semibold text-slate-900">Chemistry</h1>
      <p className="mt-1 text-sm text-slate-500">Pick an employee to see who they work well with.</p>

      <div className="mt-4 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-xs"
        />
        <PositionFilter value={roleFilter} onChange={setRoleFilter} />
      </div>

      {loading && <p className="text-sm text-slate-500">Loading employees…</p>}
      {emptyState && <p className="text-sm text-slate-500">{emptyState}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {employees.map((emp) => (
          <EmployeeCard key={emp.id} employee={emp} onClick={() => onSelect(emp)} />
        ))}
      </div>
    </div>
  );
}

export default ChemistryRoster;
