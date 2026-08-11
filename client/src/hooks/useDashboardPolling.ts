import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../lib/api';
import type { DemandLevel, Role } from '../lib/types';

export interface TodayShift {
  employeeId: string | null;
  employeeName: string | null;
  role: Role;
  startTime: string;
  endTime: string;
}

export interface TodayData {
  date: string;
  shifts: TodayShift[];
  demandLevel: DemandLevel | null;
  topEventName: string | null;
}

export interface OpenShift {
  shiftId: string;
  date: string;
  role: Role;
  startTime: string;
  endTime: string;
}

export interface PendingTimeOff {
  requestId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  reason: string | null;
}

export interface ChemistryAlert {
  shiftId: string;
  date: string;
  employeeA: string;
  employeeB: string;
  riskLevel: 'RED';
}

export interface PendingSwap {
  swapId: string;
  shiftId: string;
  originalEmployee: string;
  claimingEmployee: string;
}

export interface AlertsData {
  openShifts: OpenShift[];
  pendingTimeOff: PendingTimeOff[];
  chemistryAlerts: ChemistryAlert[];
  pendingSwaps: PendingSwap[];
}

export interface DashboardData {
  today: TodayData | null;
  alerts: AlertsData | null;
}

/**
 * Fetches GET /dashboard/today and GET /dashboard/alerts in parallel,
 * auto-refreshing on `intervalMs` (default 5 minutes) with cleanup on
 * unmount. Exposes a manual `refresh()` for the RefreshButton.
 */
export function useDashboardPolling(intervalMs = 300_000) {
  const [data, setData] = useState<DashboardData>({ today: null, alerts: null });
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setIsLoading(true);
    try {
      const [todayRes, alertsRes] = await Promise.all([
        api.get<TodayData>('/dashboard/today'),
        api.get<AlertsData>('/dashboard/alerts'),
      ]);
      setData({ today: todayRes.data, alerts: alertsRes.data });
      setLastRefreshed(new Date());
    } catch {
      // Leave prior data in place — panels render their own empty/error states.
    } finally {
      setIsLoading(false);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), intervalMs);
    return () => clearInterval(id);
  }, [refresh, intervalMs]);

  return { data, isLoading, lastRefreshed, refresh };
}

export default useDashboardPolling;
