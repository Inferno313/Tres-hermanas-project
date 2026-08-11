# Smart Scheduling Engine – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The backend is Node.js + Express with Prisma (PostgreSQL). The scheduling engine is the core algorithmic feature that auto-generates a weekly staff schedule.

## PRD Requirements – Feature 1
- Auto-generates a full weekly schedule for a given `weekStartDate`
- Respects each employee's availability windows (stored in the `Availability` table)
- Respects each employee's `maxWeeklyHours` cap
- Enforces configurable minimum staffing per role (Servers, Bussers) per shift
- Defaults to elevated weekend staffing (Saturday/Sunday require more staff)
- Flags coverage gaps (shifts where minimums cannot be met)
- Manager can override any auto-generated assignment via drag-and-drop (separate UI feature)
- Must complete generation in **<3 seconds** for up to 30 employees
- Avoids pairing employees with a RED chemistry score in the same shift where possible; emits a warning when unavoidable

## Your Task
Implement the scheduling engine for $ARGUMENTS. Produce:

### 1. Algorithm (`services/schedulingEngine.js`)
- Input: `weekStartDate` (ISO date string), `config` (min staff per role, shift windows)
- Steps:
  1. Load all active employees + their availability for the week
  2. Load chemistry scores to build a risk adjacency map
  3. For each day × each shift window, assign employees using a greedy constraint-satisfaction approach:
     - Filter eligible employees (available, not over weekly hours, time-off not approved)
     - Prefer employees not in RED-risk pairs already assigned to that shift
     - Fill SERVER slots first, then BUSSER slots
  4. Detect and collect coverage gaps (slots where minimum staffing can't be met)
  5. Return: `{ shifts: Shift[], gaps: CoverageGap[], warnings: ChemistryWarning[] }`

### 2. Express Route (`routes/schedules.js`)
- `POST /api/v1/schedules/generate` – accepts `{ weekStartDate, config? }`, calls the engine, persists generated shifts as DRAFT, returns the schedule with shifts and any warnings

### 3. Unit Tests (`tests/schedulingEngine.test.js`)
- Test: all availability constraints respected
- Test: maxWeeklyHours not exceeded
- Test: RED chemistry pairs produce warnings
- Test: coverage gap detected when staff is insufficient

Use `date-fns` for date arithmetic. Keep the algorithm in a pure function (no side effects) so it is unit-testable.
