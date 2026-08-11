import { useEffect, useState, useCallback } from 'react';
import api from '../../lib/api';
import type { RiskLevel } from '../../lib/types';
import { ChemistryEditModal } from './ChemistryEditModal';

interface MatrixEmployee {
  id: string;
  name: string;
}

interface MatrixResponse {
  employees: MatrixEmployee[];
  pairs: Record<string, RiskLevel>;
}

const CELL_STYLES: Record<RiskLevel | 'UNRATED', string> = {
  GREEN: 'bg-green-100 hover:bg-green-200',
  YELLOW: 'bg-yellow-100 hover:bg-yellow-200',
  RED: 'bg-red-100 hover:bg-red-200',
  UNRATED: 'bg-slate-100 hover:bg-slate-200',
};

const CELL_LABELS: Record<RiskLevel | 'UNRATED', string> = {
  GREEN: 'Low',
  YELLOW: 'Med',
  RED: 'High',
  UNRATED: '—',
};

function pairKey(idA: string, idB: string) {
  return idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`;
}

interface SelectedPair {
  employeeAId: string;
  employeeBId: string;
  employeeAName: string;
  employeeBName: string;
  currentRiskLevel?: RiskLevel;
}

export function ChemistryMatrix() {
  const [matrix, setMatrix] = useState<MatrixResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedPair, setSelectedPair] = useState<SelectedPair | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<MatrixResponse>('/chemistry/matrix');
      setMatrix(res.data);
    } catch {
      // The employee directory endpoint this depends on may still be under
      // construction in parallel — fail quietly to a loading/empty state
      // rather than crashing the page.
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading chemistry matrix…</div>;
  }

  if (error || !matrix || matrix.employees.length === 0) {
    return (
      <div className="p-6 text-sm text-slate-500">
        No employee data available yet. Add employees in the Employee Directory to start scoring pairs.
      </div>
    );
  }

  const { employees, pairs } = matrix;

  return (
    <div className="p-4 sm:p-6">
      <h1 className="text-lg font-semibold text-slate-900">Chemistry Risk Matrix</h1>
      <p className="mt-1 text-sm text-slate-500">
        Click any cell to set how well two employees work together on the same shift.
      </p>

      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 border-b border-slate-200 bg-white p-2 text-left font-medium text-slate-700">
                &nbsp;
              </th>
              {employees.map((emp) => (
                <th
                  key={emp.id}
                  scope="col"
                  className="min-w-[72px] border-b border-slate-200 bg-white p-2 text-center text-xs font-medium text-slate-700"
                >
                  <span className="block max-w-[72px] truncate" title={emp.name}>
                    {emp.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.map((rowEmp) => (
              <tr key={rowEmp.id}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 whitespace-nowrap border-b border-slate-100 bg-white p-2 text-left text-xs font-medium text-slate-700"
                >
                  {rowEmp.name}
                </th>
                {employees.map((colEmp) => {
                  if (rowEmp.id === colEmp.id) {
                    return (
                      <td key={colEmp.id} className="border-b border-slate-100 bg-slate-50 p-2 text-center text-xs text-slate-300">
                        —
                      </td>
                    );
                  }
                  const key = pairKey(rowEmp.id, colEmp.id);
                  const risk = pairs[key];
                  const cellClass = risk ? CELL_STYLES[risk] : CELL_STYLES.UNRATED;
                  const cellLabel = risk ? CELL_LABELS[risk] : CELL_LABELS.UNRATED;
                  return (
                    <td key={colEmp.id} className="border-b border-slate-100 p-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedPair({
                            employeeAId: rowEmp.id,
                            employeeBId: colEmp.id,
                            employeeAName: rowEmp.name,
                            employeeBName: colEmp.name,
                            currentRiskLevel: risk,
                          })
                        }
                        className={`h-8 w-full rounded text-xs font-medium text-slate-700 ${cellClass}`}
                        aria-label={`${rowEmp.name} and ${colEmp.name}: ${risk ? CELL_LABELS[risk] : 'unrated'} risk`}
                      >
                        {cellLabel}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedPair && (
        <ChemistryEditModal
          employeeAId={selectedPair.employeeAId}
          employeeBId={selectedPair.employeeBId}
          employeeAName={selectedPair.employeeAName}
          employeeBName={selectedPair.employeeBName}
          currentRiskLevel={selectedPair.currentRiskLevel}
          onClose={() => setSelectedPair(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}

export default ChemistryMatrix;
