import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { DemandForecast } from '../../lib/types';
import DemandBadge from '../common/DemandBadge';

const BAR_COLORS: Record<DemandForecast['predictedDemandLevel'], string> = {
  LOW: 'bg-green-400',
  MEDIUM: 'bg-yellow-400',
  HIGH: 'bg-red-400',
};

interface DemandWeekStripProps {
  /** ISO date (YYYY-MM-DD) for the first day of the strip. Defaults to today. */
  startDate?: string;
  /** Number of days to show. Defaults to 7. */
  days?: number;
}

function addDaysISO(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDayLabel(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00.000Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

/**
 * Horizontal 7-day demand strip. Each day shows a color bar (green/yellow/red)
 * with the demand level label (via DemandBadge, so WCAG text labeling is
 * automatic) and, on hover, a tooltip with the event/source detail if present.
 *
 * Self-contained: fetches its own data from GET /api/v1/demand-forecast, so
 * it can be dropped into the dashboard or the schedule builder without the
 * parent needing to manage forecast state.
 */
export function DemandWeekStrip({ startDate, days = 7 }: DemandWeekStripProps) {
  const [forecasts, setForecasts] = useState<DemandForecast[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const start = startDate ?? new Date().toISOString().slice(0, 10);
    const end = addDaysISO(start, days - 1);

    let cancelled = false;
    setIsLoading(true);
    setError(false);

    api
      .get('/demand-forecast', { params: { startDate: start, endDate: end } })
      .then((res) => {
        if (!cancelled) setForecasts(res.data.forecasts ?? []);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [startDate, days]);

  if (isLoading) {
    return <div className="flex gap-2 overflow-x-auto p-2 text-sm text-slate-400">Loading demand forecast…</div>;
  }

  if (error || forecasts.length === 0) {
    return (
      <div className="flex gap-2 overflow-x-auto p-2 text-sm text-slate-400">
        Demand forecast unavailable right now.
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto p-2" role="list" aria-label="7-day demand forecast">
      {forecasts.map((forecast) => (
        <div
          key={forecast.date}
          role="listitem"
          title={forecast.eventSource ?? undefined}
          className="flex min-w-[88px] flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 shadow-sm"
        >
          <span className="text-xs font-semibold text-slate-500">{formatDayLabel(forecast.date)}</span>
          <span className={`h-1.5 w-full rounded-full ${BAR_COLORS[forecast.predictedDemandLevel]}`} />
          <DemandBadge level={forecast.managerOverride ?? forecast.predictedDemandLevel} />
          {forecast.eventSource && (
            <span className="line-clamp-1 max-w-[80px] text-center text-[10px] text-slate-400">
              {forecast.eventSource}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default DemandWeekStrip;
