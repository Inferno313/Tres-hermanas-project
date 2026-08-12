/**
 * Tres Hermanas — Broadcast SMS routes
 * Manager/owner-only: compose a free-text message and send it via SMS to all
 * active employees or a hand-picked subset. Route handlers stay thin; send
 * orchestration lives in services/broadcastService.js.
 */
const express = require('express');
const { body, query, validationResult } = require('express-validator');

const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const broadcastService = require('../services/broadcastService');

const router = express.Router();

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/broadcasts
// Body: { message, recipientIds?: string[], allActive?: boolean }
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/',
  requireAuth,
  requireRole('manager'),
  [
    body('message').trim().notEmpty().withMessage('message is required').isLength({ max: 1600 }),
    body('recipientIds').optional().isArray().withMessage('recipientIds must be an array'),
    body('recipientIds.*').optional().isString(),
    body('allActive').optional().isBoolean(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { message, recipientIds, allActive } = req.body;
      const result = await broadcastService.sendBroadcast({
        message,
        recipientIds,
        allActive: Boolean(allActive),
        sentBy: req.user.clerkUserId,
      });
      res.status(201).json(result);
    } catch (err) {
      if (err.status) {
        return res.status(err.status).json({ error: err.message });
      }
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/broadcasts
// ?page=  ?limit=
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  requireAuth,
  requireRole('manager'),
  [
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { page = 1, limit = 50 } = req.query;
      const result = await broadcastService.listBroadcasts({ page, limit });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/broadcasts/:id
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', requireAuth, requireRole('manager'), async (req, res, next) => {
  try {
    const broadcast = await broadcastService.getBroadcastDetail(req.params.id);
    if (!broadcast) return res.status(404).json({ error: 'Broadcast not found' });
    res.json({ broadcast });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
