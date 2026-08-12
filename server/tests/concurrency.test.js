/**
 * Tres Hermanas — Concurrency Cap Unit Tests
 * Pure-logic only: mapWithConcurrency. No network calls, no DB.
 */
const { mapWithConcurrency } = require('../src/utils/concurrency');

describe('mapWithConcurrency', () => {
  test('preserves result order regardless of completion order', async () => {
    const items = [30, 10, 20, 5];
    const results = await mapWithConcurrency(items, 4, (delay) =>
      new Promise((resolve) => setTimeout(() => resolve(delay), delay))
    );
    expect(results).toEqual(items);
  });

  test('never exceeds the concurrency cap', async () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    let inFlight = 0;
    let maxInFlight = 0;

    await mapWithConcurrency(items, 3, async (item) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return item;
    });

    expect(maxInFlight).toBeLessThanOrEqual(3);
  });

  test('handles an empty list', async () => {
    const results = await mapWithConcurrency([], 5, (item) => item);
    expect(results).toEqual([]);
  });

  test('handles a limit larger than the item count', async () => {
    const results = await mapWithConcurrency([1, 2, 3], 100, (item) => item * 2);
    expect(results).toEqual([2, 4, 6]);
  });
});
