/**
 * Tres Hermanas — Employee Directory service layer (Feature 6)
 *
 * Query-building and mutation helpers used by routes/employees.js.
 * Keeps the route handlers thin; this file owns Prisma where-clause
 * construction and multi-step operations (soft delete, availability replace).
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

/**
 * Build a Prisma `where` clause from list query params.
 * @param {object} params
 * @param {string} [params.role]      'SERVER' | 'BUSSER'
 * @param {string} [params.isActive]  'true' | 'false' (query params are always strings)
 * @param {string} [params.search]    case-insensitive substring match on name
 */
function buildEmployeeSearchWhere({ role, isActive, search }) {
  const where = { deletedAt: null };

  if (role === 'SERVER' || role === 'BUSSER') {
    where.role = role;
  }

  if (isActive === 'true') where.isActive = true;
  if (isActive === 'false') where.isActive = false;

  if (search) {
    where.name = { contains: search, mode: 'insensitive' };
  }

  return where;
}

/**
 * List employees with pagination.
 */
async function listEmployees({ role, isActive, search, page = 1, limit = 50 }) {
  const where = buildEmployeeSearchWhere({ role, isActive, search });
  const skip = (page - 1) * limit;

  const [employees, total] = await Promise.all([
    prisma.employee.findMany({
      where,
      include: { availability: true },
      orderBy: { name: 'asc' },
      skip,
      take: limit,
    }),
    prisma.employee.count({ where }),
  ]);

  return { employees, total, page, limit };
}

/**
 * Full profile: employee + availability + time-off requests.
 */
async function getEmployeeProfile(id) {
  return prisma.employee.findFirst({
    where: { id, deletedAt: null },
    include: {
      availability: { orderBy: { dayOfWeek: 'asc' } },
      timeOffRequests: { orderBy: { date: 'desc' } },
    },
  });
}

async function createEmployee(data) {
  return prisma.employee.create({
    data: {
      name: data.name,
      role: data.role,
      accessLevel: data.accessLevel ?? 'STAFF',
      email: data.email,
      phone: data.phone ?? null,
      clerkUserId: data.clerkUserId ?? null,
      maxWeeklyHours: data.maxWeeklyHours ?? 40,
    },
  });
}

async function updateEmployee(id, data) {
  // Only allow whitelisted fields through — prevents clients from setting
  // isActive/deletedAt directly (that's what DELETE /:id is for).
  const allowed = ['name', 'role', 'accessLevel', 'email', 'phone', 'clerkUserId', 'maxWeeklyHours'];
  const patch = {};
  for (const key of allowed) {
    if (data[key] !== undefined) patch[key] = data[key];
  }

  return prisma.employee.update({ where: { id }, data: patch });
}

/**
 * Soft-delete: deactivate, never hard-delete (preserves schedule/audit history).
 */
async function softDeleteEmployee(id) {
  return prisma.employee.update({
    where: { id },
    data: { isActive: false, deletedAt: new Date() },
  });
}

/**
 * Replace an employee's full weekly availability template in one transaction.
 * @param {string} employeeId
 * @param {Array<{dayOfWeek: number, startTime: string, endTime: string}>} windows
 */
async function replaceAvailability(employeeId, windows) {
  return prisma.$transaction(async (tx) => {
    await tx.availability.deleteMany({ where: { employeeId } });

    if (windows.length === 0) return [];

    await tx.availability.createMany({
      data: windows.map((w) => ({
        employeeId,
        dayOfWeek: w.dayOfWeek,
        startTime: w.startTime,
        endTime: w.endTime,
      })),
    });

    return tx.availability.findMany({
      where: { employeeId },
      orderBy: { dayOfWeek: 'asc' },
    });
  });
}

async function listTimeOffRequests(employeeId) {
  return prisma.timeOffRequest.findMany({
    where: { employeeId },
    orderBy: { date: 'desc' },
  });
}

async function createTimeOffRequest(employeeId, { date, reason }) {
  return prisma.timeOffRequest.create({
    data: { employeeId, date: new Date(date), reason: reason ?? null },
  });
}

async function updateTimeOffStatus(employeeId, requestId, status) {
  // Guard employeeId so one employee's request ID can't be mutated via another's URL.
  const request = await prisma.timeOffRequest.findFirst({
    where: { id: requestId, employeeId },
  });
  if (!request) return null;

  return prisma.timeOffRequest.update({
    where: { id: requestId },
    data: { status },
  });
}

module.exports = {
  buildEmployeeSearchWhere,
  listEmployees,
  getEmployeeProfile,
  createEmployee,
  updateEmployee,
  softDeleteEmployee,
  replaceAvailability,
  listTimeOffRequests,
  createTimeOffRequest,
  updateTimeOffStatus,
};
