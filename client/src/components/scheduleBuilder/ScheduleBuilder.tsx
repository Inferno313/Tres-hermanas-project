import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { addDays, format, parseISO } from 'date-fns';
import { DndContext, type DragEndEvent } from '@dnd-kit/core';
import api from '../../lib/api';
import type { DemandLevel, Employee, RiskLevel, Role, Schedule, Shift } from '../../lib/types';
import WeeklyGrid from './WeeklyGrid';
import UndoRedoBar from './UndoRedoBar';
import PublishBar from './PublishBar';
import CopyWeekBar from './CopyWeekBar';
import RoleFilter from './RoleFilter';
import MinStaffingConfig from './MinStaffingConfig';
import ShiftCard from './ShiftCard';
import useUndoRedo from '../../hooks/useUndoRedo';
import { SHIFT_WINDOWS } from './shiftWindows';

function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error ?? err.message;
  }
  return 'Something went wrong.';
}

function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`;
}

export function ScheduleBuilder() {
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const [weekStartDate, setWeekStartDate] = useState<string | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<Schedule['status'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copySuccess, setCopySuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<Role | 'ALL'>('ALL');
  const [showMinStaffing, setShowMinStaffing] = useState(false);
  const [mobileMoveShift, setMobileMoveShift] = useState<Shift | null>(null);
  const [mobileMoveCandidates, setMobileMoveCandidates] = useState<Employee[]>([]);
  const [conflict, setConflict] = useState<{
    targetShift: Shift;
    sourceShift: Shift;
    conflictName: string;
  } | null>(null);

  // Chemistry matrix — fetched best-effort; the chemistry feature's backend may
  // still be mid-build in parallel, so a failed fetch just disables the check.
  const [chemistryPairs, setChemistryPairs] = useState<Record<string, RiskLevel> | null>(null);

  // Demand forecast per date — same best-effort defensiveness.
  const [demandByDate, setDemandByDate] = useState<Record<string, DemandLevel>>({});

  const shiftsHistory = useUndoRedo<Shift[]>([]);
  const shifts = shiftsHistory.state;

  const days = useMemo(() => {
    if (!weekStartDate) return [];
    const start = parseISO(weekStartDate);
    return Array.from({ length: 7 }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
  }, [weekStartDate]);

  const loadScheduleDetail = useCallback(async (id: string) => {
    const { data } = await api.get<{ schedule: Schedule }>(`/schedules/${id}`);
    setScheduleId(data.schedule.id);
    setWeekStartDate(data.schedule.weekStartDate.slice(0, 10));
    setScheduleStatus(data.schedule.status);
    shiftsHistory.set(data.schedule.shifts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLatestDraft = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ schedules: { id: string; status: string }[] }>(
        '/schedules',
        { params: { status: 'DRAFT' } }
      );
      if (data.schedules.length > 0) {
        await loadScheduleDetail(data.schedules[0].id);
      } else {
        setScheduleId(null);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [loadScheduleDetail]);

  useEffect(() => {
    void loadLatestDraft();
  }, [loadLatestDraft]);

  // Best-effort chemistry matrix fetch — chemistry feature owns this endpoint.
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ pairs: Record<string, RiskLevel> }>('/chemistry/matrix')
      .then(({ data }) => {
        if (!cancelled) setChemistryPairs(data.pairs);
      })
      .catch(() => {
        if (!cancelled) setChemistryPairs(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Best-effort demand forecast fetch — demand-forecasting feature owns this endpoint.
  useEffect(() => {
    if (days.length === 0) return;
    let cancelled = false;
    api
      .get<{ forecasts?: { date: string; predictedDemandLevel: DemandLevel }[] }>(
        '/demand-forecast',
        { params: { startDate: days[0], endDate: days[days.length - 1] } }
      )
      .then(({ data }) => {
        if (cancelled) return;
        const map: Record<string, DemandLevel> = {};
        for (const f of data.forecasts ?? []) {
          map[f.date.slice(0, 10)] = f.predictedDemandLevel;
        }
        setDemandByDate(map);
      })
      .catch(() => {
        if (!cancelled) setDemandByDate({});
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const getChemistryRisk = useCallback(
    (shift: Shift, othersInSlot: Shift[]): RiskLevel | null => {
      if (!chemistryPairs || !shift.employeeId) return null;
      let worst: RiskLevel | null = null;
      for (const other of othersInSlot) {
        if (!other.employeeId) continue;
        const risk = chemistryPairs[pairKey(shift.employeeId, other.employeeId)];
        if (risk === 'RED') return 'RED';
        if (risk === 'YELLOW') worst = 'YELLOW';
        else if (risk === 'GREEN' && worst === null) worst = 'GREEN';
      }
      return worst;
    },
    [chemistryPairs]
  );

  async function handleGenerate(startDateInput: string) {
    setGenerating(true);
    setError(null);
    try {
      const { data } = await api.post<{ schedule: Schedule }>('/schedules/generate', {
        weekStartDate: startDateInput,
      });
      await loadScheduleDetail(data.schedule.id);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setGenerating(false);
    }
  }

  async function handlePublish() {
    if (!scheduleId) return;
    setPublishing(true);
    setError(null);
    try {
      await api.post(`/schedules/${scheduleId}/publish`);
      await loadScheduleDetail(scheduleId);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setPublishing(false);
    }
  }

  async function handleCopyToNextWeek() {
    if (!scheduleId) return;
    setCopying(true);
    setError(null);
    setCopySuccess(null);
    try {
      const { data } = await api.post<{ schedule: Schedule }>(
        `/schedules/${scheduleId}/copy-next-week`
      );
      const copiedWeekLabel = format(parseISO(data.schedule.weekStartDate.slice(0, 10)), 'MMM d, yyyy');
      setCopySuccess(`Copied to a new draft for the week of ${copiedWeekLabel}.`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setCopying(false);
    }
  }

  /**
   * Reassigns `targetShift` to the employee currently on `sourceShift`. On a
   * real cross-slot drag, the source slot is cleared (employeeId: null) so
   * the employee doesn't end up double-booked; if the target slot already
   * had an occupant, they're bumped to unassigned and a warning surfaces so
   * the manager can give them a new slot.
   */
  const commitMove = useCallback(
    async (sourceShift: Shift, targetShift: Shift) => {
      if (!scheduleId || !sourceShift.employeeId || !sourceShift.employee) return;
      if (targetShift.isLocked) {
        setWarning('That slot is locked and cannot be modified.');
        return;
      }
      if (sourceShift.isLocked && sourceShift.id !== targetShift.id) {
        setWarning('That employee’s current slot is locked and cannot be modified.');
        return;
      }

      // A "real" move drags between two distinct slots; the mobile picker
      // reassigns a single slot in place (sourceShift is a synthetic stand-in
      // built from the picked candidate, sharing the target's id).
      const isRealMove = sourceShift.id !== targetShift.id;
      const previousOccupant = targetShift.employee;
      try {
        await api.patch(`/schedules/${scheduleId}/shifts/${targetShift.id}`, {
          employeeId: sourceShift.employeeId,
        });
        if (isRealMove) {
          await api.patch(`/schedules/${scheduleId}/shifts/${sourceShift.id}`, {
            employeeId: null,
          });
        }
        shiftsHistory.set(
          shifts.map((s) => {
            if (s.id === targetShift.id) {
              return { ...s, employeeId: sourceShift.employeeId, employee: sourceShift.employee };
            }
            if (isRealMove && s.id === sourceShift.id) {
              return { ...s, employeeId: null, employee: null };
            }
            return s;
          })
        );
        if (isRealMove && previousOccupant) {
          setWarning(
            `${previousOccupant.name}, who was previously in this slot, is now unassigned — give them a new slot if they still need one.`
          );
        } else {
          setWarning(null);
        }
      } catch (err) {
        setWarning(extractApiError(err));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheduleId, shifts]
  );

  function attemptMove(sourceShift: Shift, targetShift: Shift) {
    const sameSlotOthers = shifts.filter(
      (s) =>
        s.id !== targetShift.id &&
        s.date === targetShift.date &&
        s.startTime === targetShift.startTime &&
        s.endTime === targetShift.endTime &&
        s.employeeId
    );
    if (chemistryPairs && sourceShift.employeeId) {
      const conflictShift = sameSlotOthers.find(
        (s) => chemistryPairs[pairKey(sourceShift.employeeId!, s.employeeId!)] === 'RED'
      );
      if (conflictShift) {
        setConflict({
          sourceShift,
          targetShift,
          conflictName: conflictShift.employee?.name ?? 'this employee',
        });
        return;
      }
    }
    void commitMove(sourceShift, targetShift);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const sourceShift = active.data.current?.shift as Shift | undefined;
    const targetShift = shifts.find((s) => s.id === over.id);
    if (!sourceShift || !targetShift || sourceShift.id === targetShift.id) return;
    attemptMove(sourceShift, targetShift);
  }

  // Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo — local history only; undoing does
  // not re-PATCH the server, it just restores a prior in-memory snapshot.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const meta = e.ctrlKey || e.metaKey;
      if (!meta || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) shiftsHistory.redo();
      else shiftsHistory.undo();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openMobileMove(shift: Shift) {
    setMobileMoveShift(shift);
    try {
      const { data } = await api.get<{ employees: Employee[] }>('/employees', {
        params: { role: shift.role, isActive: true },
      });
      setMobileMoveCandidates(data.employees ?? []);
    } catch {
      setMobileMoveCandidates([]);
    }
  }

  async function pickMobileCandidate(employee: Employee) {
    if (!mobileMoveShift) return;
    await commitMove({ ...mobileMoveShift, employeeId: employee.id, employee }, mobileMoveShift);
    setMobileMoveShift(null);
  }

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading schedule…</div>;
  }

  if (!scheduleId) {
    const nextMonday = format(addDays(new Date(), ((8 - new Date().getDay()) % 7) || 7), 'yyyy-MM-dd');
    return (
      <div className="flex flex-col items-center gap-4 p-10 text-center">
        <p className="text-slate-600">No draft schedule yet for the upcoming week.</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="button"
          disabled={generating}
          onClick={() => void handleGenerate(nextMonday)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-slate-800"
        >
          {generating ? 'Generating…' : `Generate Schedule (week of ${nextMonday})`}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Week of {weekStartDate ? format(parseISO(weekStartDate), 'MMM d, yyyy') : ''}
          </h1>
          <span className="text-xs text-slate-500">Status: {scheduleStatus}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RoleFilter value={roleFilter} onChange={setRoleFilter} />
          <UndoRedoBar
            canUndo={shiftsHistory.canUndo}
            canRedo={shiftsHistory.canRedo}
            undoCount={shiftsHistory.undoCount}
            onUndo={shiftsHistory.undo}
            onRedo={shiftsHistory.redo}
          />
          <button
            type="button"
            onClick={() => setShowMinStaffing((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Min Staffing
          </button>
          <CopyWeekBar
            disabled={!scheduleId}
            isCopying={copying}
            weekStartDate={weekStartDate}
            onCopy={handleCopyToNextWeek}
          />
          <PublishBar
            disabled={scheduleStatus !== 'DRAFT'}
            isPublishing={publishing}
            onPublish={handlePublish}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {copySuccess && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800"
        >
          <span>{copySuccess}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setCopySuccess(null)}
            className="text-green-500 hover:text-green-700"
          >
            ✕
          </button>
        </div>
      )}
      {warning && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          <span>{warning}</span>
          <button
            type="button"
            aria-label="Dismiss warning"
            onClick={() => setWarning(null)}
            className="text-amber-500 hover:text-amber-700"
          >
            ✕
          </button>
        </div>
      )}

      {showMinStaffing && <MinStaffingConfig onClose={() => setShowMinStaffing(false)} />}

      <DndContext onDragEnd={handleDragEnd}>
        <WeeklyGrid
          days={days}
          shifts={shifts}
          roleFilter={roleFilter}
          demandByDate={demandByDate}
          getChemistryRisk={getChemistryRisk}
        />
      </DndContext>

      {/* Mobile day-accordion — replaces the grid below the sm breakpoint; drag
          is disabled here per spec, "Move" opens the picker below instead. */}
      <div className="flex flex-col gap-2 sm:hidden">
        {days.map((date) => {
          const dayShifts = shifts
            .filter((s) => s.date.slice(0, 10) === date)
            .filter((s) => roleFilter === 'ALL' || s.role === roleFilter);
          return (
            <details key={date} className="rounded-lg border border-slate-200 bg-white">
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-800">
                {format(parseISO(date), 'EEEE, MMM d')}
                {demandByDate[date] && <span className="ml-2 text-xs text-slate-500">({demandByDate[date]})</span>}
              </summary>
              <div className="flex flex-col gap-2 px-3 pb-3">
                {SHIFT_WINDOWS.map((window) => {
                  const windowShifts = dayShifts.filter(
                    (s) => s.startTime === window.startTime && s.endTime === window.endTime
                  );
                  if (windowShifts.length === 0) return null;
                  return (
                    <div key={window.key}>
                      <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                        {window.label}
                      </span>
                      <div className="mt-1 flex flex-col gap-1">
                        {windowShifts.map((shift) => (
                          <ShiftCard
                            key={shift.id}
                            shift={shift}
                            chemistryRisk={getChemistryRisk(
                              shift,
                              windowShifts.filter((s) => s.id !== shift.id)
                            )}
                            onMoveClick={openMobileMove}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>

      {conflict && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chemistry conflict warning"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 className="text-base font-semibold text-slate-900">High-risk pairing</h2>
            <p className="mt-2 text-sm text-slate-600">
              {conflict.sourceShift.employee?.name} and {conflict.conflictName} have a{' '}
              <strong>high-risk</strong> chemistry rating and would share this shift. Continue anyway?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConflict(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const { sourceShift, targetShift } = conflict;
                  setConflict(null);
                  void commitMove(sourceShift, targetShift);
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                Assign Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {mobileMoveShift && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Move shift"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:hidden"
        >
          <div className="max-h-[70vh] w-full overflow-y-auto rounded-t-lg bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Move {mobileMoveShift.role === 'SERVER' ? 'Server' : 'Busser'} slot
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setMobileMoveShift(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {mobileMoveCandidates.length === 0 && (
                <p className="py-4 text-center text-sm text-slate-500">No eligible employees found.</p>
              )}
              {mobileMoveCandidates.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => void pickMobileCandidate(emp)}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  {emp.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ScheduleBuilder;
