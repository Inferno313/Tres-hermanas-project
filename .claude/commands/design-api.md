# REST API Routes – Tres Hermanas Scheduling Platform

## Project Context
Tres Hermanas is a restaurant staff scheduling platform with a Node.js + Express backend hosted on Railway. The API is consumed by a React frontend on Vercel.

**Stack:** Node.js, Express, Prisma (PostgreSQL), Redis, Clerk JWT middleware for auth.

All routes are prefixed `/api/v1`. Protected routes require a valid Clerk JWT in the `Authorization: Bearer <token>` header. The auth middleware extracts `clerkUserId` and attaches it to `req.user`.

## PRD Features Requiring API Coverage
1. **Scheduling Engine** – generate, read, update, publish, lock schedules and shifts
2. **Chemistry Scoring** – CRUD for employee pair risk scores
3. **Role Assignment** – part of employee and shift models
4. **Demand Forecasting** – trigger forecast refresh, read forecast by date range
5. **Schedule Builder** – drag-and-drop shift moves (PATCH shift reassignment)
6. **Employee Directory** – full CRUD for employees, availability, time-off requests
7. **Shift Swap Marketplace** – post swap request, claim, approve/reject
8. **Operations Dashboard** – aggregated read endpoints (today's staff, open shifts, risk alerts)

## Your Task
Design and generate the Express route files for $ARGUMENTS.

For each resource, provide:
- **Route file** (`routes/[resource].js`) with Express Router
- **HTTP method, path, auth requirement, and one-line description** for every endpoint
- **Controller stubs** with JSDoc describing params, body schema, and response shape
- **Validation middleware** using `express-validator` for POST/PATCH bodies
- Any Redis cache headers (`Cache-Control`) or invalidation patterns for GET routes

### Required Resource Groups
```
/api/v1/employees          GET, POST, GET/:id, PATCH/:id, DELETE/:id
/api/v1/employees/:id/availability   GET, PUT (replace full week)
/api/v1/employees/:id/time-off       GET, POST, PATCH/:requestId
/api/v1/schedules          GET, POST, GET/:id, PATCH/:id
/api/v1/schedules/:id/publish        POST
/api/v1/schedules/:id/shifts         GET, POST, PATCH/:shiftId, DELETE/:shiftId
/api/v1/chemistry          GET, POST, PATCH/:id, DELETE/:id
/api/v1/demand-forecast    GET (by ?startDate=&endDate=), POST /refresh
/api/v1/shift-swaps        GET, POST, PATCH/:id/claim, PATCH/:id/approve
/api/v1/dashboard          GET /today, GET /alerts, GET /open-shifts
```

Performance constraint: schedule generation must respond in <3 seconds for 30 employees.
