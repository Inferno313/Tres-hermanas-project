require('dotenv').config();

const express = require('express');
const cors = require('cors');

const schedulesRouter = require('./routes/schedules');
const employeesRouter = require('./routes/employees');
const chemistryRouter = require('./routes/chemistry');
const demandForecastRouter = require('./routes/demandForecast');
const shiftSwapsRouter = require('./routes/shiftSwaps');
const dashboardRouter = require('./routes/dashboard');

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

// ── 404 ─────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Error handler ────────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🌮  Tres Hermanas API running on http://localhost:${PORT}`);
});

module.exports = app;
