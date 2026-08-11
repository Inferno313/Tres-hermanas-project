import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { Employee, Role } from '../../lib/types';
import { AddEmployeeModal } from './AddEmployeeModal';
import { EmployeeCard } from './EmployeeCard';
import { EmployeeDetailModal } from './EmployeeDetailModal';

type RoleFilter = 'ALL' | Role;

export function EmployeeDirectory() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
      : 'No employees yet. Add your first employee to get started.';
  }, [loading, employees.length, search, roleFilter]);

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Employee Directory</h1>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          + Add Employee
        </button>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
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

      {loading && <p className="text-sm text-slate-500">Loading employees…</p>}
      {emptyState && <p className="text-sm text-slate-500">{emptyState}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {employees.map((emp) => (
          <EmployeeCard key={emp.id} employee={emp} onClick={() => setSelectedId(emp.id)} />
        ))}
      </div>

      {addOpen && (
        <AddEmployeeModal
          onClose={() => setAddOpen(false)}
          onCreated={(emp) => {
            setEmployees((prev) => [...prev, emp].sort((a, b) => a.name.localeCompare(b.name)));
            setAddOpen(false);
          }}
        />
      )}

      {selectedId && (
        <EmployeeDetailModal
          employeeId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={(updated) =>
            setEmployees((prev) => prev.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)))
          }
          onDeactivated={(id) => setEmployees((prev) => prev.filter((e) => e.id !== id))}
        />
      )}
    </div>
  );
}

export default EmployeeDirectory;
