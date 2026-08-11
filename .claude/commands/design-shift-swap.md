# Shift Swap Marketplace – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The Shift Swap Marketplace allows employees to post shifts they cannot work and claim shifts from other employees, reducing manager involvement in last-minute schedule changes.

**Stack:** React + Tailwind (frontend), Node.js + Express + Prisma (backend).

## PRD Requirements – Feature 7
- Employee posts a shift they want to give away (creates a ShiftSwapRequest with status OPEN)
- Another eligible employee claims the open shift
- **Role compatibility validation:** the claiming employee must have the same role as the shift requires
- Manager approves or rejects the swap request (status → APPROVED or REJECTED)
- On APPROVED: the Shift record is updated to the new employee; original employee is freed
- Full swap history is logged (never delete swap records)
- Open swap requests are surfaced in the Operations Dashboard as alerts
- Employees can only post swaps for published, non-locked shifts they are assigned to

## Your Task
Build the shift swap marketplace for $ARGUMENTS.

### 1. Backend (`routes/shiftSwaps.js` + `services/shiftSwapService.js`)
- `GET /api/v1/shift-swaps` – list swap requests; filter by `?status=OPEN&employeeId=`
- `POST /api/v1/shift-swaps` – employee posts a swap `{ shiftId }` (auth: must be the assigned employee)
- `PATCH /api/v1/shift-swaps/:id/claim` – employee claims an open swap `{}` (auth: any active employee with matching role)
  - Validate: claiming employee has correct role, shift is still OPEN, not claiming own shift
  - Update status to CLAIMED
- `PATCH /api/v1/shift-swaps/:id/approve` – manager approves `{ decision: 'APPROVED' | 'REJECTED' }`
  - On APPROVED: update `Shift.employeeId` to the claimer; update status to APPROVED
  - On REJECTED: reset status to OPEN (claimer can be cleared, shift goes back to market)
- Business rule: a shift can only have one active swap request at a time (enforce with a unique partial index on `shiftId` where `status IN ('OPEN', 'CLAIMED')`)

### 2. React UI (`components/shiftSwap/`)
- `ShiftSwapMarketplace.tsx` – page listing all OPEN swap requests as cards; employees can claim from here
- `SwapRequestCard.tsx` – shows: shift date/time, role badge, original employee name, time since posted; "Claim Shift" button (disabled if role mismatch or own shift)
- `MySwapRequests.tsx` – panel showing the current employee's posted and claimed swaps with status chips
- `SwapApprovalQueue.tsx` – manager view; lists CLAIMED swaps awaiting decision; Approve / Reject buttons

### 3. Role Validation Utility (`utils/swapValidation.ts`)
```ts
function canClaimSwap(employee: Employee, swap: ShiftSwapRequest & { shift: Shift }): { eligible: boolean; reason?: string }
```
- Returns `{ eligible: false, reason: 'Role mismatch' }` if employee role ≠ shift role
- Returns `{ eligible: false, reason: 'Own shift' }` if employee is the original assignee
- Returns `{ eligible: true }` otherwise

### 4. Audit Trail
Every status transition on `ShiftSwapRequest` writes an entry to the `AuditLog` table with `entityType: 'SHIFT_SWAP'`, `entityId`, `action`, `performedBy`, and a diff JSON showing old→new employee assignment.

Mobile: the marketplace page renders as a scrollable list of cards at 375px. The "Claim" button is a full-width button at the bottom of each card for easy thumb reach.
