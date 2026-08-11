# Operations Dashboard – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The Operations Dashboard is the manager's home screen — a real-time summary view of today's staffing, demand forecast, open shifts, pending requests, and risk alerts.

**Stack:** React + Tailwind (frontend), Node.js + Express + Prisma (backend), Redis (cache for dashboard aggregates).

## PRD Requirements – Feature 8
- **Today's Staff Grid:** who is working today, grouped by role, with shift times
- **Demand Forecast Summary:** today's and next 6 days' demand level (LOW/MEDIUM/HIGH) as a visual strip
- **Open Shifts:** count and list of shifts with no employee assigned + OPEN swap requests
- **Time-Off Requests:** pending requests awaiting manager approval
- **Chemistry Risk Alerts:** any RED-pair conflicts in the current published schedule
- All data loads on page open; auto-refreshes every 5 minutes (or on manual refresh button click)
- Dashboard is the default landing page after login

## Your Task
Build the operations dashboard for $ARGUMENTS.

### 1. Backend – Aggregated Dashboard Endpoints (`routes/dashboard.js`)
- `GET /api/v1/dashboard/today` – returns:
  ```json
  {
    "date": "2026-03-19",
    "shifts": [{ "employeeId", "employeeName", "role", "startTime", "endTime" }],
    "demandLevel": "HIGH",
    "topEventName": "Concert at Venue X"
  }
  ```
  Cache in Redis with 5-minute TTL keyed by date.

- `GET /api/v1/dashboard/alerts` – returns:
  ```json
  {
    "openShifts": [{ "shiftId", "date", "role", "startTime", "endTime" }],
    "pendingTimeOff": [{ "requestId", "employeeName", "date", "reason" }],
    "chemistryAlerts": [{ "shiftId", "date", "employeeA", "employeeB", "riskLevel": "RED" }],
    "pendingSwaps": [{ "swapId", "shiftId", "originalEmployee", "claimingEmployee" }]
  }
  ```

- `GET /api/v1/dashboard/week-forecast` – returns 7-day demand forecast array (passes through to DemandForecast service with Redis cache)

### 2. React UI (`components/dashboard/`)
```
OperationsDashboard.tsx         – page wrapper; owns refresh timer, data fetching
├── TodayStaffGrid.tsx          – grouped by role; employee name + shift time chips
├── DemandWeekStrip.tsx         – 7-day horizontal strip (import from forecast feature)
├── AlertsPanel.tsx             – tabbed: Open Shifts | Time-Off | Chemistry | Swaps
│   ├── OpenShiftsList.tsx
│   ├── TimeOffQueue.tsx        – approve/deny inline
│   ├── ChemistryAlertsList.tsx
│   └── SwapApprovalQueue.tsx   – (import from shift-swap feature)
└── RefreshButton.tsx           – manual refresh with loading spinner + last-refreshed timestamp
```

### 3. Auto-Refresh Hook (`hooks/useDashboardPolling.ts`)
```ts
function useDashboardPolling(intervalMs = 300_000): { data, isLoading, lastRefreshed, refresh }
```
- Uses `setInterval` with cleanup on unmount
- Calls all three dashboard endpoints in parallel with `Promise.all`
- Exposes a manual `refresh()` function for the RefreshButton

### 4. Empty States
Each panel must have a meaningful empty state:
- No shifts today → "No shifts scheduled for today. Generate a schedule to get started."
- No alerts → "All clear — no open shifts, pending requests, or risk alerts."

Mobile layout (375px): stack all panels vertically; Today's Staff Grid becomes a horizontal scroll chip strip; DemandWeekStrip becomes a horizontally scrollable row.

WCAG 2.1 AA: demand level colors (green/yellow/red) must include text labels, not color alone.
