# Database Schema – Tres Hermanas Scheduling Platform

## Project Context
Tres Hermanas is a web-based staff scheduling and demand forecasting platform for a restaurant. The tech stack is:
- **ORM:** Prisma with PostgreSQL
- **Cache:** Redis (for session data and rate-limited API responses)
- **Auth:** Clerk (user identity is external; store `clerkUserId` as the link)
- **Hosting:** Railway (backend) + Vercel (frontend)

All entities must support soft-delete via an `isActive` / `deletedAt` field. Data retention is 12 months minimum.

## PRD Entities & Relationships
Design a complete Prisma schema (`schema.prisma`) covering:

### Core Entities
- **Employee** – name, role (SERVER | BUSSER), clerkUserId, isActive, maxWeeklyHours, availability templates, class schedules
- **Availability** – recurring weekly availability windows per employee (day of week, startTime, endTime)
- **Schedule** – weekly schedule header (weekStartDate, status: DRAFT | PUBLISHED | LOCKED, createdBy)
- **Shift** – individual shift assigned to an employee (scheduleId, employeeId, date, startTime, endTime, role, isLocked)
- **ChemistryScore** – risk pairing between two employees (employeeAId, employeeBId, riskLevel: GREEN | YELLOW | RED, notes)
- **ShiftSwapRequest** – employee posts an open shift; another claims it (shiftId, requestedById, claimedById, status: OPEN | CLAIMED | APPROVED | REJECTED, roleRequired)
- **TimeOffRequest** – employee requests time off (employeeId, date, reason, status: PENDING | APPROVED | DENIED)
- **DemandForecast** – cached demand prediction per date (date, predictedDemandLevel: LOW | MEDIUM | HIGH, eventSource, suggestedStaffCount, fetchedAt)
- **AuditLog** – immutable log of schedule changes (entityType, entityId, action, performedBy, timestamp, diff JSON)

### Relationships
- Employee 1:N Shifts, 1:N Availability, 1:N TimeOffRequests, N:M ChemistryScore
- Schedule 1:N Shifts
- Shift 1:1 ShiftSwapRequest

## Your Task
Generate a complete, production-ready `prisma/schema.prisma` file for $ARGUMENTS.

Include:
- Datasource block (PostgreSQL, env var `DATABASE_URL`)
- Generator block (prisma-client-js)
- All models with proper field types, `@id`, `@default`, `@relation`, `@@index`, and `@@unique` decorators
- Enum definitions for all enum fields
- `createdAt` / `updatedAt` timestamps on every model
- `deletedAt DateTime?` for soft-delete on Employee, Schedule, and Shift
- Indexes on foreign keys and frequently queried fields (date, weekStartDate, clerkUserId)
- A brief comment above each model explaining its purpose

After the schema, output the Prisma migration command to run locally.
