import { useDroppable } from '@dnd-kit/core';
import type { RiskLevel, Shift } from '../../lib/types';
import ShiftCard from './ShiftCard';

interface ShiftSlotProps {
  shift: Shift;
  chemistryRisk?: RiskLevel | null;
  onMoveClick?: (shift: Shift) => void;
}

// Droppable cell for exactly one role position within one (day, shift window).
// Every position — filled or an open coverage gap — has its own Shift row from
// the scheduling engine, so a slot maps 1:1 to a shift id.
export function ShiftSlot({ shift, chemistryRisk, onMoveClick }: ShiftSlotProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: shift.id,
    data: { shift },
    disabled: shift.isLocked,
  });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-md p-0.5 transition-colors ${
        isOver ? 'bg-blue-100 ring-2 ring-blue-400' : ''
      }`}
    >
      <ShiftCard shift={shift} chemistryRisk={chemistryRisk} onMoveClick={onMoveClick} />
    </div>
  );
}

export default ShiftSlot;
