import { useState } from 'react';
import type { AlertsData } from '../../hooks/useDashboardPolling';
import OpenShiftsList from './OpenShiftsList';
import TimeOffQueue from './TimeOffQueue';
import ChemistryAlertsList from './ChemistryAlertsList';
import SwapApprovalQueue from '../shiftSwap/SwapApprovalQueue';

type Tab = 'open' | 'timeoff' | 'chemistry' | 'swaps';

interface Props {
  alerts: AlertsData | null;
  onTimeOffDecided: () => void;
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'open', label: 'Open Shifts' },
  { key: 'timeoff', label: 'Time-Off' },
  { key: 'chemistry', label: 'Chemistry' },
  { key: 'swaps', label: 'Swaps' },
];

export function AlertsPanel({ alerts, onTimeOffDecided }: Props) {
  const [tab, setTab] = useState<Tab>('open');

  const counts = {
    open: alerts?.openShifts.length ?? 0,
    timeoff: alerts?.pendingTimeOff.length ?? 0,
    chemistry: alerts?.chemistryAlerts.length ?? 0,
    swaps: alerts?.pendingSwaps.length ?? 0,
  };
  const isAllClear = Object.values(counts).every((c) => c === 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Alerts">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 px-4 py-2 text-sm font-medium ${
              tab === t.key
                ? 'border-b-2 border-slate-900 text-slate-900'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
            {counts[t.key] > 0 ? ` (${counts[t.key]})` : ''}
          </button>
        ))}
      </div>

      <div className="p-4">
        {isAllClear ? (
          <p className="text-sm text-slate-500">
            All clear — no open shifts, pending requests, or risk alerts.
          </p>
        ) : (
          <>
            {tab === 'open' && <OpenShiftsList shifts={alerts?.openShifts ?? []} />}
            {tab === 'timeoff' && (
              <TimeOffQueue requests={alerts?.pendingTimeOff ?? []} onDecided={onTimeOffDecided} />
            )}
            {tab === 'chemistry' && <ChemistryAlertsList alerts={alerts?.chemistryAlerts ?? []} />}
            {tab === 'swaps' && <SwapApprovalQueue />}
          </>
        )}
      </div>
    </div>
  );
}

export default AlertsPanel;
