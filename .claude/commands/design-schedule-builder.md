# Drag-and-Drop Schedule Builder – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform. The schedule builder is the primary manager interface: a visual weekly grid where shifts are represented as cards that can be dragged between time slots and employees.

**Stack:** React, `dnd-kit` (drag-and-drop), Tailwind CSS, hosted on Vercel. Backend: Node.js + Express + Prisma.

## PRD Requirements – Feature 5
- Card-based worker representation; each shift card shows employee name, role badge, and chemistry risk badge
- Drag-and-drop to move a shift card to a different employee or time slot
- Dropping triggers a PATCH `/api/v1/schedules/:id/shifts/:shiftId` call to persist the reassignment
- Chemistry risk check fires on drop: if the move creates a RED pair in the same shift, show a warning dialog (manager can confirm or cancel)
- **10-step undo/redo** for drag operations (undo before publish only)
- Shifts are **locked** post-publish — locked cards show a lock icon and cannot be dragged
- Weekly grid view: columns = days (Mon–Sun), rows = shift windows (e.g., Lunch, Dinner)
- Mobile responsive: at 375px, grid collapses to a stacked day-by-day accordion view
- Demand badges on each day column header (from DemandForecast feature)

## Your Task
Build the schedule builder UI for $ARGUMENTS.

### 1. Component Tree (`components/scheduleBuilder/`)
```
ScheduleBuilder.tsx          – top-level; owns undo/redo state and DnD context
├── WeeklyGrid.tsx           – renders day columns × shift-window rows
│   ├── DayColumn.tsx        – one column per day with DemandBadge in header
│   └── ShiftSlot.tsx        – droppable cell (dnd-kit useDroppable)
│       └── ShiftCard.tsx    – draggable card (dnd-kit useDraggable)
│           ├── RoleBadge.tsx
│           └── ChemistryBadge.tsx
├── UndoRedoBar.tsx          – undo/redo buttons + step counter
└── PublishBar.tsx           – "Publish Schedule" button + confirmation modal
```

### 2. Drag-and-Drop Logic
- Use `dnd-kit`'s `DndContext`, `useDraggable`, `useDroppable`
- On `onDragEnd`: validate the drop target (correct role slot, not locked, not same position)
- Check chemistry risk before committing; show `ChemistryWarningModal` if RED conflict
- Push the move to an undo stack (max 10 items); clear redo stack on new move

### 3. Undo/Redo (`hooks/useUndoRedo.ts`)
- `useUndoRedo<T>(initialState)` hook returning `{ state, set, undo, redo, canUndo, canRedo }`
- Stores snapshots of the full `shifts[]` array
- Keyboard shortcuts: `Ctrl+Z` / `Cmd+Z` for undo, `Ctrl+Shift+Z` / `Cmd+Shift+Z` for redo

### 4. API Integration
- On mount: `GET /api/v1/schedules/:id` to load shifts
- On drag commit: `PATCH /api/v1/schedules/:id/shifts/:shiftId` `{ employeeId, date, startTime, endTime }`
- On publish: `POST /api/v1/schedules/:id/publish` → all shifts become locked

### 5. Mobile Accordion View
At `max-width: 375px`, replace the grid with a vertical list of `DayAccordion` components. Each day expands to show its shift cards stacked vertically. Drag-and-drop is disabled on mobile; use a "Move" button that opens a bottom sheet picker instead.

All interactive elements must meet WCAG 2.1 AA contrast ratios and have `aria-label` attributes.
