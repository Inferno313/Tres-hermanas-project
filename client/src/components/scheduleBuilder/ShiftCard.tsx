import { useDraggable } from '@dnd-kit/core';
import type { RiskLevel, Shift } from '../../lib/types';
import RoleBadge from '../common/RoleBadge';
import ChemistryBadge from '../common/ChemistryBadge';

interface ShiftCardProps {
  shift: Shift;
  chemistryRisk?: RiskLevel | null;
  onMoveClick?: (shift: Shift) => void; // mobile "Move" button
}

// Assigned-worker card. Draggable on desktop; locked shifts (post-publish) are frozen.
export function ShiftCard({ shift, chemistryRisk, onMoveClick }: ShiftCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: shift.id,
    data: { shift },
    disabled: shift.isLocked || !shift.employeeId,
  });

  if (!shift.employeeId || !shift.employee) {
    return (
      <div
        className="flex min-h-[60px] items-center justify-center rounded-md border border-dashed border-gray-300 bg-gray-50 px-2 py-2 text-xs text-gray-500"
        aria-label={`Open ${shift.role.toLowerCase()} slot, unassigned`}
      >
        Open — {shift.role === 'SERVER' ? 'Server' : 'Busser'}
      </div>
    );
  }

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 20 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      role="button"
      aria-label={`${shift.employee.name}, ${shift.role.toLowerCase()}${
        shift.isLocked ? ', locked' : ', draggable'
      }`}
      className={`flex min-h-[60px] flex-col gap-1 rounded-md border px-2 py-2 text-xs shadow-sm ${
        shift.isLocked
          ? 'cursor-not-allowed border-gray-300 bg-gray-100 opacity-80'
          : 'cursor-grab border-slate-300 bg-white hover:shadow-md active:cursor-grabbing'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate font-medium text-slate-800">{shift.employee.name}</span>
        {shift.isLocked && (
          <span aria-hidden="true" title="Locked">
            🔒
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <RoleBadge role={shift.role} />
        <ChemistryBadge riskLevel={chemistryRisk} />
      </div>
      {!shift.isLocked && onMoveClick && (
        <button
          type="button"
          className="mt-1 w-full rounded border border-slate-300 bg-slate-50 py-1 text-[11px] font-medium text-slate-700 sm:hidden"
          aria-label={`Move ${shift.employee.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onMoveClick(shift);
          }}
        >
          Move
        </button>
      )}
    </div>
  );
}

export default ShiftCard;
