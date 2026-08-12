/**
 * Tres Hermanas — Broadcast Service Unit Tests
 * Pure-logic only: normalizeRecipients, summarizeResults. No network calls, no DB —
 * resolveTargetEmployees/sendBroadcast/listBroadcasts/getBroadcastDetail touch
 * Prisma/Twilio and are intentionally not covered here.
 */
const { normalizeRecipients, summarizeResults } = require('../src/services/broadcastService');

describe('normalizeRecipients', () => {
  test('marks employees with a valid phone as PENDING with a normalized snapshot', () => {
    const [result] = normalizeRecipients([{ id: 'emp1', phone: '555-123-4567' }]);
    expect(result).toEqual({
      employeeId: 'emp1',
      phoneSnapshot: '+15551234567',
      status: 'PENDING',
      errorMessage: null,
    });
  });

  test('marks employees with no phone as SKIPPED', () => {
    const [result] = normalizeRecipients([{ id: 'emp2', phone: null }]);
    expect(result.status).toBe('SKIPPED');
    expect(result.phoneSnapshot).toBeNull();
    expect(result.errorMessage).toBe('No valid phone number on file');
  });

  test('marks employees with an unnormalizable phone as SKIPPED', () => {
    const [result] = normalizeRecipients([{ id: 'emp3', phone: 'not a phone' }]);
    expect(result.status).toBe('SKIPPED');
  });

  test('handles an empty employee list', () => {
    expect(normalizeRecipients([])).toEqual([]);
  });
});

describe('summarizeResults', () => {
  test('tallies counts by status', () => {
    const recipients = [
      { status: 'SENT' },
      { status: 'SENT' },
      { status: 'FAILED' },
      { status: 'SKIPPED' },
      { status: 'SKIPPED' },
      { status: 'SKIPPED' },
    ];
    expect(summarizeResults(recipients)).toEqual({ sentCount: 2, failedCount: 1, skippedCount: 3 });
  });

  test('returns zero counts for an empty list', () => {
    expect(summarizeResults([])).toEqual({ sentCount: 0, failedCount: 0, skippedCount: 0 });
  });
});
