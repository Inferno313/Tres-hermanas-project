import useDashboardPolling from '../../hooks/useDashboardPolling';
import TodayStaffGrid from './TodayStaffGrid';
import AlertsPanel from './AlertsPanel';
import RefreshButton from './RefreshButton';
import DemandWeekStrip from '../forecast/DemandWeekStrip';
import DemandBadge from '../common/DemandBadge';

/**
 * The manager's home screen — today's staffing, the week's demand forecast,
 * and everything needing a decision (open shifts, time-off, chemistry risk,
 * pending swaps). Auto-refreshes every 5 minutes; RefreshButton triggers a
 * manual refresh.
 */
export function OperationsDashboard() {
  const { data, isLoading, lastRefreshed, refresh } = useDashboardPolling();

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Operations Dashboard</h1>
          {data.today && (
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
              <span>
                {new Date(`${data.today.date}T00:00:00Z`).toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  timeZone: 'UTC',
                })}
              </span>
              {data.today.demandLevel && <DemandBadge level={data.today.demandLevel} />}
              {data.today.topEventName && <span>· {data.today.topEventName}</span>}
            </div>
          )}
        </div>
        <RefreshButton isLoading={isLoading} lastRefreshed={lastRefreshed} onRefresh={refresh} />
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Today's Staff</h2>
        <TodayStaffGrid shifts={data.today?.shifts ?? []} />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">7-Day Demand Forecast</h2>
        <DemandWeekStrip />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Needs Attention</h2>
        <AlertsPanel alerts={data.alerts} onTimeOffDecided={refresh} />
      </section>
    </div>
  );
}

export default OperationsDashboard;
