# Employee Chemistry Risk Scoring – Tres Hermanas

## Project Context
Tres Hermanas is a restaurant scheduling platform built with React + Tailwind (frontend) and Node.js + Express + Prisma (backend). Employee chemistry scoring tracks how well pairs of employees work together, helping managers avoid high-conflict combinations.

## PRD Requirements – Feature 2
- Risk levels: **GREEN** (good pair), **YELLOW** (minor friction), **RED** (avoid pairing)
- Color-coded visual risk matrix displayed in the manager UI
- Scheduling engine avoids RED pairs; emits a warning when a RED pair must share a shift
- Manager can override any pairing warning and proceed anyway
- Manager can add/edit/delete chemistry scores for any employee pair
- Scores are directional-agnostic (A→B same as B→A; store with `employeeAId < employeeBId` to enforce uniqueness)

## Your Task
Design and implement the chemistry scoring system for $ARGUMENTS.

### 1. Backend (`routes/chemistry.js` + `services/chemistryService.js`)
- `GET /api/v1/chemistry` – list all scores (optionally filtered by `?employeeId=`)
- `POST /api/v1/chemistry` – create a score `{ employeeAId, employeeBId, riskLevel, notes? }`; enforce uniqueness (upsert pattern)
- `PATCH /api/v1/chemistry/:id` – update riskLevel or notes
- `DELETE /api/v1/chemistry/:id` – remove a score (pair reverts to unrated / neutral)
- `GET /api/v1/chemistry/matrix` – return a full N×N adjacency object keyed by employeeId pairs, useful for the UI matrix render

### 2. React UI Components (`components/chemistry/`)
- `ChemistryMatrix.tsx` – displays an N×N grid of employee pairs
  - Rows and columns are employee names
  - Each cell is color-coded: green / yellow / red / gray (unrated)
  - Clicking a cell opens an edit modal
- `ChemistryEditModal.tsx` – form to set riskLevel (radio: GREEN/YELLOW/RED) and optional notes; save calls PATCH or POST
- `ChemistryBadge.tsx` – small reusable badge component (used on shift cards in the schedule builder)

### 3. Scheduling Engine Integration
- Export a `buildRiskMap(chemistryScores)` utility that returns a `Map<"idA-idB", RiskLevel>` for O(1) pair lookup
- Used by the scheduling engine to avoid RED pairs and emit `ChemistryWarning[]`

All UI must be mobile-responsive (375px minimum) and WCAG 2.1 AA compliant (color is not the only indicator — include a text label alongside color).
