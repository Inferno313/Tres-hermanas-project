/**
 * Shared Redis client — used by demand forecasting (6h forecast cache) and
 * the operations dashboard (5min aggregate cache). Single connection reused
 * across the app rather than each feature opening its own.
 */
const Redis = require('ioredis');

let client = null;

function getRedisClient() {
  if (!client) {
    client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 2,
      lazyConnect: false,
    });
    client.on('error', (err) => {
      console.error('Redis connection error:', err.message);
    });
  }
  return client;
}

/**
 * Get + JSON.parse a cached value; returns null on miss or parse failure.
 */
async function getCached(key) {
  try {
    const raw = await getRedisClient().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error(`Redis GET failed for key "${key}":`, err.message);
    return null;
  }
}

/**
 * JSON.stringify + set a value with a TTL in seconds.
 */
async function setCached(key, value, ttlSeconds) {
  try {
    await getRedisClient().set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    console.error(`Redis SET failed for key "${key}":`, err.message);
  }
}

module.exports = { getRedisClient, getCached, setCached };
