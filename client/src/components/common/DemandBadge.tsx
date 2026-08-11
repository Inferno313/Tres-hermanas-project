import type { DemandLevel } from '../../lib/types';

const DEMAND_STYLES: Record<DemandLevel, string> = {
  LOW: 'bg-green-100 text-green-800 border-green-300',
  MEDIUM: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  HIGH: 'bg-red-100 text-red-800 border-red-300',
};

const DEMAND_LABELS: Record<DemandLevel, string> = {
  LOW: 'Low demand',
  MEDIUM: 'Normal demand',
  HIGH: 'High demand',
};

// WCAG 2.1 AA: color is paired with a text label, never color alone.
export function DemandBadge({ level }: { level: DemandLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${DEMAND_STYLES[level]}`}
    >
      {DEMAND_LABELS[level]}
    </span>
  );
}

export default DemandBadge;
