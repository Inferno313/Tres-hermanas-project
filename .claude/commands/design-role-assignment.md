# Role Assignment System – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. Employees have one of two roles: **SERVER** or **BUSSER**. Roles determine shift eligibility, visual representation in the UI, and minimum staffing rules.

**Stack:** React + Tailwind (frontend), Node.js + Express + Prisma (backend).

## PRD Requirements – Feature 3
- Two roles: SERVER and BUSSER (stored as a Prisma enum)
- Each employee has a single primary role
- Shift cards in the schedule builder are color-coded by role (e.g., blue = Server, orange = Busser)
- Configurable minimum staff per role per shift (e.g., minimum 3 Servers + 2 Bussers on Saturday dinner)
- Shift swap marketplace validates that the claiming employee has the correct role
- Role is displayed prominently on the employee directory card and the shift card

## Your Task
Implement the role assignment system for $ARGUMENTS.

### 1. Prisma Schema Additions
- Confirm `Role` enum: `enum Role { SERVER BUSSER }`
- `Employee.role: Role` field
- `Shift.role: Role` field (the role required for that shift slot)
- `ShiftConfig` model (optional, if configuring minimums): `{ dayOfWeek, shiftWindow, minServers, minBussers }`

### 2. Backend
- `PATCH /api/v1/employees/:id` – allow updating `role` field
- Validation in shift assignment: reject assigning an employee to a shift whose role doesn't match their role
- Minimum staffing check in the scheduling engine: per shift, count assigned Servers and Bussers against `ShiftConfig` minimums; surface gaps

### 3. React UI
- `RoleBadge.tsx` – pill component that renders role name with the correct color token
  - SERVER → `bg-blue-100 text-blue-800`
  - BUSSER → `bg-orange-100 text-orange-800`
- `ShiftCard.tsx` – uses `RoleBadge` and applies a left border color matching the role
- `RoleFilter.tsx` – filter bar in the schedule builder to show/hide shifts by role
- `MinStaffingConfig.tsx` – settings panel where manager configures minimum SERVER/BUSSER counts per day/shift window

All role filtering and color-coding must work at 375px viewport width (mobile).
