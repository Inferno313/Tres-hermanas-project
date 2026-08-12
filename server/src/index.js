require('dotenv').config();

const express = require('express');
const cors = require('cors');

const schedulesRouter = require('./routes/schedules');
const employeesRouter = require('./routes/employees');
const chemistryRouter = require('./routes/chemistry');
const demandForecastRouter = require('./routes/demandForecast');
const shiftSwapsRouter = require('./routes/shiftSwaps');
const dashboardRouter = require('./routes/dashboard');
const broadcastsRouter = require('./routes/broadcasts');
const { ensureEmployeeDirectory } = require('./services/directorySeed');

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

// ── Health check ────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/v1/schedules', schedulesRouter);
app.use('/api/v1/employees', employeesRouter);
app.use('/api/v1/chemistry', chemistryRouter);
app.use('/api/v1/demand-forecast', demandForecastRouter);
app.use('/api/v1/shift-swaps', shiftSwapsRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/broadcasts', broadcastsRouter);

// ── 404 ─────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Error handler ────────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// Sync the Employee Directory roster before accepting traffic — guarantees
// the real employee list is present on every launch, even against a fresh
// or wiped local database. Best-effort: a sync failure (e.g. migrations not
// run yet) is logged, not fatal, so the API still comes up and other routes
// keep working.
async function start() {
  try {
    const employees = await ensureEmployeeDirectory();
    console.log(`👥  Employee directory synced (${employees.length} employees)`);
  } catch (err) {
    console.error('⚠️  Employee directory sync failed:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`🌮  Tres Hermanas API running on http://localhost:${PORT}`);
  });
}

start();

module.exports = app;
