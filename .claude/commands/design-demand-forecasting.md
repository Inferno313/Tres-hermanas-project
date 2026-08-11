# Demand Forecasting – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The demand forecasting feature pulls local event data and historical weekend patterns to predict high-traffic days, then automatically suggests increased staffing levels for those dates.

**Stack:** Node.js + Express (backend), React + Tailwind (frontend), Redis (cache), PostgreSQL via Prisma (persistent forecast storage).

**External APIs:**
- **PredictHQ** – returns local events (concerts, sports, festivals) near the restaurant's location
- **Ticketmaster** – supplementary event data for venue-based events

## PRD Requirements – Feature 4
- Integrates PredictHQ and Ticketmaster APIs
- Combines local event data with historical weekend patterns (weekends default to higher demand)
- Classifies each date as LOW / MEDIUM / HIGH demand
- HIGH demand days trigger automatic staffing adjustment suggestions (extra staff)
- Forecasts are cached in Redis (TTL: 6 hours) to avoid repeated API calls; persisted in PostgreSQL for history
- Displayed in the Operations Dashboard as a weekly demand summary
- Manager can manually override a day's demand classification
- Forecast fetch can be triggered manually via API

## Your Task
Build the demand forecasting integration for $ARGUMENTS.

### 1. API Integration Service (`services/demandForecastService.js`)
- `fetchPredictHQEvents(startDate, endDate)` – calls PredictHQ Events API with lat/lng and date range; returns array of `{ date, eventName, expectedAttendance }`
- `fetchTicketmasterEvents(startDate, endDate)` – calls Ticketmaster Discovery API; returns similar shape
- `mergeForecast(events, dateRange)` – combines both sources; applies weekend multiplier; scores each date as LOW/MEDIUM/HIGH based on total expected attendance thresholds (configurable)
- `cacheForecast(forecasts)` – writes to Redis with 6-hour TTL; also upserts into `DemandForecast` table via Prisma
- Store API keys in `.env`: `PREDICTHQ_API_KEY`, `TICKETMASTER_API_KEY`, `RESTAURANT_LAT`, `RESTAURANT_LNG`

### 2. Express Routes (`routes/demandForecast.js`)
- `GET /api/v1/demand-forecast?startDate=&endDate=` – returns cached or DB forecast for date range
- `POST /api/v1/demand-forecast/refresh` – forces re-fetch from both APIs for the next 7 days; manager-only
- `PATCH /api/v1/demand-forecast/:date/override` – manager overrides demand level for a specific date

### 3. React UI (`components/forecast/`)
- `DemandWeekStrip.tsx` – horizontal 7-day strip shown on the dashboard; each day has a color bar (green/yellow/red) with the demand level and event name if applicable
- `DemandBadge.tsx` – small reusable badge used on the schedule builder calendar to signal high-demand days

### 4. Scheduling Engine Hook
When generating a schedule, call `getDemandForDate(date)` from the forecast service. If HIGH, increase suggested staff count by a configurable multiplier (default 1.25×, rounded up).

Handle API errors gracefully: if both external APIs fail, fall back to weekend heuristic only (Friday/Saturday/Sunday = MEDIUM, Monday–Thursday = LOW).
