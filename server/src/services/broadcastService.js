/**
 * Tres Hermanas — Broadcast SMS service layer
 *
 * Lets a manager send a free-text SMS to all active employees or a hand-picked
 * subset. Sends fire concurrently (capped, see utils/concurrency.js) within the
 * request — no job queue, per the app's current scale and infra.
 */
const { PrismaClient } = require('@prisma/client');
const { toE164 } = require('../utils/phone');
const { mapWithConcurrency } = require('../utils/concurrency');
const smsService = require('../services/smsService');

const prisma = new PrismaClient();

const DEFAULT_SEND_CONCURRENCY = 10;

/**
 * Pure: maps employees to their initial recipient row shape.
 * Employees with no normalizable phone are SKIPPED up front rather than
 * attempted, so a batch never hard-fails because of bad contact data.
 */
function normalizeRecipients(employees) {
  return employees.map((employee) => {
    const phoneSnapshot = toE164(employee.phone);
    if (!phoneSnapshot) {
      return {
        employeeId: employee.id,
        phoneSnapshot: null,
        status: 'SKIPPED',
        errorMessage: 'No valid phone number on file',
      };
    }
    return { employeeId: employee.id, phoneSnapshot, status: 'PENDING', errorMessage: null };
  });
}

/**
 * Pure: tallies final recipient statuses into Broadcast summary counts.
 */
function summarizeResults(recipients) {
  return recipients.reduce(
    (totals, r) => {
      if (r.status === 'SENT') totals.sentCount += 1;
      else if (r.status === 'FAILED') totals.failedCount += 1;
      else if (r.status === 'SKIPPED') totals.skippedCount += 1;
      return totals;
    },
    { sentCount: 0, failedCount: 0, skippedCount: 0 }
  );
}

/**
 * Resolves the employees a broadcast should target. Always restricted to
 * active, non-deleted employees — a deactivated employee is never a valid
 * SMS target, whether picked explicitly or via "all active".
 */
async function resolveTargetEmployees({ recipientIds, allActive }) {
  const where = { isActive: true, deletedAt: null };
  if (!allActive && Array.isArray(recipientIds) && recipientIds.length > 0) {
    where.id = { in: recipientIds };
  }
  return prisma.employee.findMany({ where });
}

async function sendBroadcast({ message, recipientIds, allActive, sentBy }) {
  const employees = await resolveTargetEmployees({ recipientIds, allActive });

  if (employees.length === 0) {
    const err = new Error('No matching active employees found');
    err.status = 400;
    throw err;
  }

  const recipientScope = allActive || !recipientIds?.length ? 'ALL_ACTIVE' : 'SELECTED';

  const broadcast = await prisma.broadcast.create({
    data: {
      message,
      sentBy,
      recipientScope,
      totalRecipients: employees.length,
    },
  });

  const initialRecipients = normalizeRecipients(employees);
  const recipientRows = await Promise.all(
    initialRecipients.map((r) =>
      prisma.broadcastRecipient.create({
        data: { broadcastId: broadcast.id, ...r },
      })
    )
  );

  const pending = recipientRows.filter((r) => r.status === 'PENDING');
  const concurrency = Number(process.env.BROADCAST_SEND_CONCURRENCY) || DEFAULT_SEND_CONCURRENCY;

  const sent = await mapWithConcurrency(pending, concurrency, async (recipient) => {
    const result = await smsService.sendSms({ to: recipient.phoneSnapshot, body: message });
    return prisma.broadcastRecipient.update({
      where: { id: recipient.id },
      data: result.success
        ? { status: 'SENT', twilioMessageSid: result.sid }
        : { status: 'FAILED', errorMessage: result.error },
    });
  });

  const skipped = recipientRows.filter((r) => r.status === 'SKIPPED');
  const finalRecipients = [...sent, ...skipped];
  const totals = summarizeResults(finalRecipients);

  const updatedBroadcast = await prisma.broadcast.update({
    where: { id: broadcast.id },
    data: totals,
  });

  const recipientsWithEmployee = await prisma.broadcastRecipient.findMany({
    where: { broadcastId: broadcast.id },
    include: { employee: { select: { id: true, name: true, phone: true } } },
  });

  return { broadcast: updatedBroadcast, recipients: recipientsWithEmployee };
}

async function listBroadcasts({ page = 1, limit = 50 } = {}) {
  const skip = (page - 1) * limit;
  const [broadcasts, total] = await Promise.all([
    prisma.broadcast.findMany({ orderBy: { createdAt: 'desc' }, skip, take: limit }),
    prisma.broadcast.count(),
  ]);
  return { broadcasts, total, page, limit };
}

async function getBroadcastDetail(id) {
  return prisma.broadcast.findUnique({
    where: { id },
    include: {
      recipients: {
        include: { employee: { select: { id: true, name: true, phone: true } } },
      },
    },
  });
}

module.exports = {
  normalizeRecipients,
  summarizeResults,
  resolveTargetEmployees,
  sendBroadcast,
  listBroadcasts,
  getBroadcastDetail,
};
