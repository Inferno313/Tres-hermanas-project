// Shared domain types — mirrors server/prisma/schema.prisma.
// All feature components should import from here rather than redefining these shapes.

export type Role = 'SERVER' | 'BUSSER';
export type RiskLevel = 'GREEN' | 'YELLOW' | 'RED';
export type ScheduleStatus = 'DRAFT' | 'PUBLISHED' | 'LOCKED';
export type SwapStatus = 'OPEN' | 'CLAIMED' | 'APPROVED' | 'REJECTED';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'DENIED';
export type DemandLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type AccessLevel = 'STAFF' | 'MANAGER';
export type BroadcastRecipientStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface Availability {
  id: string;
  employeeId: string;
  dayOfWeek: number; // 0=Sun .. 6=Sat
  startTime: string; // "HH:MM"
  endTime: string;
}

export interface Employee {
  id: string;
  name: string;
  role: Role;
  accessLevel: AccessLevel;
  email: string;
  phone?: string | null;
  clerkUserId?: string | null;
  maxWeeklyHours: number;
  isActive: boolean;
  deletedAt?: string | null;
  availability?: Availability[];
  timeOffRequests?: TimeOffRequest[];
  createdAt: string;
  updatedAt: string;
}

export interface Shift {
  id: string;
  scheduleId: string;
  employeeId: string | null;
  employee?: { id: string; name: string; role: Role } | null;
  date: string;
  startTime: string;
  endTime: string;
  role: Role;
  isLocked: boolean;
}

export interface Schedule {
  id: string;
  weekStartDate: string;
  status: ScheduleStatus;
  createdBy: string;
  shifts: Shift[];
}

export interface ChemistryScore {
  id: string;
  employeeAId: string;
  employeeBId: string;
  riskLevel: RiskLevel;
  notes?: string | null;
}

export interface TimeOffRequest {
  id: string;
  employeeId: string;
  date: string;
  reason?: string | null;
  status: RequestStatus;
}

export interface ShiftSwapRequest {
  id: string;
  shiftId: string;
  requestedById: string;
  claimedById?: string | null;
  status: SwapStatus;
  shift?: Shift;
  requestedBy?: { id: string; name: string; role: Role };
  claimedBy?: { id: string; name: string; role: Role } | null;
}

export interface DemandForecast {
  id: string;
  date: string;
  predictedDemandLevel: DemandLevel;
  eventSource?: string | null;
  suggestedStaffCount?: number | null;
  managerOverride?: DemandLevel | null;
}

export interface BroadcastRecipientResult {
  id: string;
  employeeId: string;
  employee?: { id: string; name: string; phone?: string | null };
  phoneSnapshot?: string | null;
  status: BroadcastRecipientStatus;
  twilioMessageSid?: string | null;
  errorMessage?: string | null;
}

export interface Broadcast {
  id: string;
  message: string;
  sentBy: string;
  recipientScope: 'ALL_ACTIVE' | 'SELECTED';
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  createdAt: string;
  recipients?: BroadcastRecipientResult[];
}
