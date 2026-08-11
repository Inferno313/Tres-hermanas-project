import type { RiskLevel } from '../../lib/types';

const RISK_STYLES: Record<RiskLevel, string> = {
  GREEN: 'bg-green-100 text-green-800 border-green-300',
  YELLOW: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  RED: 'bg-red-100 text-red-800 border-red-300',
};

const RISK_LABELS: Record<RiskLevel, string> = {
  GREEN: 'Low risk',
  YELLOW: 'Medium risk',
  RED: 'High risk',
};

// WCAG 2.1 AA: never rely on color alone — every badge carries a text label.
export function ChemistryBadge({ riskLevel }: { riskLevel: RiskLevel | null | undefined }) {
  if (!riskLevel) {
    return (
      <span className="inline-flex items-center rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
        Unrated
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${RISK_STYLES[riskLevel]}`}
    >
      {RISK_LABELS[riskLevel]}
    </span>
  );
}

export default ChemistryBadge;
