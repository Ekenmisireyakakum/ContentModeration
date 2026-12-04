const express = require('express');
const router = express.Router();

const appealController = require('../controllers/appealController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validateCreateAppeal, validateResolveAppeal } = require('../middleware/validate');

// GET  /api/v1/appeals/stats          — admin only
router.get('/stats', requireRole('admin'), appealController.getStats);

// GET  /api/v1/appeals                — reporter: own; admin/moderator: all
router.get('/', verifyToken, appealController.listAppeals);

// GET  /api/v1/appeals/:appealId      — reporter (own) or admin/moderator
router.get('/:appealId', verifyToken, appealController.getAppeal);

// POST /api/v1/appeals                — reporter files appeal
router.post('/', [verifyToken, validateCreateAppeal], appealController.createAppeal);

// PATCH /api/v1/appeals/:appealId/assign    — admin assigns to self
router.patch('/:appealId/assign', requireRole('admin'), appealController.assignAppeal);

// PATCH /api/v1/appeals/:appealId/resolve   — admin resolves
router.patch('/:appealId/resolve', [requireRole('admin'), validateResolveAppeal], appealController.resolveAppeal);

// PATCH /api/v1/appeals/:appealId/withdraw  — reporter withdraws
router.patch('/:appealId/withdraw', verifyToken, appealController.withdrawAppeal);

module.exports = router;
