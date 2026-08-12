/**
 * Tres Hermanas — Phone Normalization Unit Tests
 * Pure-logic only: toE164. No network calls, no DB.
 */
const { toE164 } = require('../src/utils/phone');

describe('toE164', () => {
  test('passes through an already-E.164 number', () => {
    expect(toE164('+15005550006')).toBe('+15005550006');
  });

  test('normalizes a 10-digit US number by prepending +1', () => {
    expect(toE164('5551234567')).toBe('+15551234567');
    expect(toE164('(555) 123-4567')).toBe('+15551234567');
    expect(toE164('555-123-4567')).toBe('+15551234567');
  });

  test('normalizes an 11-digit number with a leading 1', () => {
    expect(toE164('15551234567')).toBe('+15551234567');
    expect(toE164('1 (555) 123-4567')).toBe('+15551234567');
  });

  test('returns null for garbage, too-short, or too-long input', () => {
    expect(toE164('12345')).toBeNull();
    expect(toE164('not a phone number')).toBeNull();
    expect(toE164('999999999999999999')).toBeNull();
  });

  test('returns null for null/empty/non-string input', () => {
    expect(toE164(null)).toBeNull();
    expect(toE164(undefined)).toBeNull();
    expect(toE164('')).toBeNull();
    expect(toE164(5551234567)).toBeNull();
  });
});
