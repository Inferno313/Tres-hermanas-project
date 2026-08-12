// In-process concurrency cap for fan-out work — NOT a job queue. Runs `fn`
// over `items` with at most `limit` in flight at once, preserving result order.
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  const workerCount = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}

module.exports = { mapWithConcurrency };
