import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../lib/api';
import type { ChemistryScore, Employee, RiskLevel } from '../../lib/types';
import { ChemistryBadge } from '../common/ChemistryBadge';
import { PositionFilter, type PositionFilterValue } from '../common/PositionFilter';
import { RoleBadge } from '../common/RoleBadge';
import { groupByRisk } from '../../utils/chemistry';
import { initials } from '../../utils/formatting';
import { ChemistryEditModal } from './ChemistryEditModal';

interface PairInfo {
  scoreId?: string;
  riskLevel?: RiskLevel;
  notes?: string;
}

interface SelectedPair {
  employeeAId: string;
  employeeBId: string;
  employeeAName: string;
  employeeBName: string;
  scoreId?: string;
  currentRiskLevel?: RiskLevel;
  currentNotes?: string;
}

function PairCard({
  other,
  pair,
  onClick,
}: {
  other: Employee;
  pair: PairInfo;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-slate-300 hover:shadow"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-white">
        {initials(other.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="truncate block font-medium text-slate-900">{other.name}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <RoleBadge role={other.role} />
          <ChemistryBadge riskLevel={pair.riskLevel} />
        </span>
      </span>
    </button>
  );
}

export function ChemistryRelationships({
  selectedEmployee,
  onBack,
}: {
  selectedEmployee: Employee;
  onBack: () => void;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [scores, setScores] = useState<ChemistryScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<PositionFilterValue>('ALL');
  const [selectedPair, setSelectedPair] = useState<SelectedPair | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (roleFilter !== 'ALL') params.role = roleFilter;
    if (search) params.search = search;

    const [employeesRes, scoresRes] = await Promise.all([
      api.get('/employees', { params }),
      api.get<{ scores: ChemistryScore[] }>('/chemistry', { params: { employeeId: selectedEmployee.id } }),
    ]);

    setEmployees(employeesRes.data.employees.filter((e: Employee) => e.id !== selectedEmployee.id));
    setScores(scoresRes.data.scores);
    setLoading(false);
  }, [roleFilter, search, selectedEmployee.id]);

  useEffect(() => {
    load();
  }, [load]);

  const pairFor = useMemo(() => {
    const map = new Map<string, PairInfo>();
    for (const score of scores) {
      const otherId = score.employeeAId === selectedEmployee.id ? score.employeeBId : score.employeeAId;
      map.set(otherId, { scoreId: score.id, riskLevel: score.riskLevel, notes: score.notes ?? undefined });
    }
    return (employeeId: string): PairInfo => map.get(employeeId) ?? {};
  }, [scores, selectedEmployee.id]);

  const groups = useMemo(
    () => groupByRisk(employees, (emp) => pairFor(emp.id).riskLevel),
    [employees, pairFor]
  );

  return (
    <div className="p-4 sm:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        ← All employees
      </button>

      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-800 text-base font-semibold text-white">
          {initials(selectedEmployee.name)}
        </span>
        <div>
          <h1 className="text-lg font-semibold text-slate-900">{selectedEmployee.name}</h1>
          <RoleBadge role={selectedEmployee.role} />
        </div>
      </div>

      <div className="mt-5 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-xs"
        />
        <PositionFilter value={roleFilter} onChange={setRoleFilter} />
      </div>

      {loading && <p className="text-sm text-slate-500">Loading…</p>}

      {!loading && employees.length === 0 && (
        <p className="text-sm text-slate-500">No other employees match your filters.</p>
      )}

      {!loading && (
        <div className="space-y-6">
          {groups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <section key={group.key}>
                <h2 className="text-sm font-semibold text-slate-700">{group.title}</h2>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((other) => {
                    const pair = pairFor(other.id);
                    return (
                      <PairCard
                        key={other.id}
                        other={other}
                        pair={pair}
                        onClick={() =>
                          setSelectedPair({
                            employeeAId: selectedEmployee.id,
                            employeeBId: other.id,
                            employeeAName: selectedEmployee.name,
                            employeeBName: other.name,
                            scoreId: pair.scoreId,
                            currentRiskLevel: pair.riskLevel,
                            currentNotes: pair.notes,
                          })
                        }
                      />
                    );
                  })}
                </div>
              </section>
            ))}
        </div>
      )}

      {selectedPair && (
        <ChemistryEditModal
          employeeAId={selectedPair.employeeAId}
          employeeBId={selectedPair.employeeBId}
          employeeAName={selectedPair.employeeAName}
          employeeBName={selectedPair.employeeBName}
          scoreId={selectedPair.scoreId}
          currentRiskLevel={selectedPair.currentRiskLevel}
          currentNotes={selectedPair.currentNotes}
          onClose={() => setSelectedPair(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}

export default ChemistryRelationships;
