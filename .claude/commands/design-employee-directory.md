# Employee Directory – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The Employee Directory is the centralized registry where managers create and manage employee profiles, set availability templates, and control account status.

**Stack:** React + Tailwind (frontend), Node.js + Express + Prisma (backend), Clerk for auth.

## PRD Requirements – Feature 6
- Centralized registry: every employee has a profile with name, role (SERVER/BUSSER), contact info, and status (active/inactive)
- **Availability templates:** recurring weekly availability per day (e.g., "Available Mon 4pm–10pm")
- **Class schedules:** additional blocked-time windows (student employees with school hours)
- **Max weekly hours:** soft cap enforced during schedule generation
- Add / edit / soft-delete (deactivate) employees — no hard deletes
- Manager can view all employees in a list or card grid; filter by role, status, or name search
- Employee profiles are linked to Clerk user accounts via `clerkUserId`

## Your Task
Build the employee directory for $ARGUMENTS.

### 1. Backend (`routes/employees.js` + `services/employeeService.js`)
- `GET /api/v1/employees` – list all; supports `?role=SERVER&isActive=true&search=name` query params; paginated (page, limit)
- `POST /api/v1/employees` – create employee `{ name, role, clerkUserId?, email, phone?, maxWeeklyHours }`
- `GET /api/v1/employees/:id` – full profile including availability and time-off requests
- `PATCH /api/v1/employees/:id` – partial update any profile field
- `DELETE /api/v1/employees/:id` – soft-delete (set `isActive: false`, `deletedAt: now()`)
- `PUT /api/v1/employees/:id/availability` – replace full weekly availability template (array of `{ dayOfWeek, startTime, endTime }`)
- `GET /api/v1/employees/:id/time-off` – list time-off requests
- `POST /api/v1/employees/:id/time-off` – submit a time-off request `{ date, reason? }`
- `PATCH /api/v1/employees/:id/time-off/:requestId` – approve/deny `{ status: 'APPROVED' | 'DENIED' }`

### 2. React UI (`components/employees/`)
- `EmployeeDirectory.tsx` – page wrapper with search bar, role filter tabs, and a responsive card grid
- `EmployeeCard.tsx` – shows avatar initials, name, role badge, status indicator; click → EmployeeDetailModal
- `EmployeeDetailModal.tsx` – tabbed modal: Profile | Availability | Time-Off Requests
  - **Profile tab:** edit name, role, email, phone, max weekly hours; deactivate button
  - **Availability tab:** 7-day availability grid; each day has a time range picker or "Unavailable" toggle
  - **Time-Off tab:** list of requests with status; manager can approve/deny inline
- `AddEmployeeModal.tsx` – form to create a new employee profile

### 3. Availability Grid (`components/employees/AvailabilityGrid.tsx`)
- 7-column grid (Mon–Sun)
- Each cell has a toggle (Available / Unavailable) and a time range picker when available
- Saves on blur or explicit "Save Availability" button
- Visually matches the schedule builder grid for consistency

All forms use controlled React state and `react-hook-form` + `zod` for validation. Mobile layout stacks cards vertically at 375px.
