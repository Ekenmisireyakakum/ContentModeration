const express = require('express');
const router = express.Router();

const platformController = require('../controllers/platformController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validateCreateTakedown, validateReviewTakedown, validatePlatformProfile } = require('../middleware/validate');

// Profile
router.get('/profile', requireRole('platform', 'admin'), platformController.getProfile);
router.put('/profile', [requireRole('platform'), validatePlatformProfile], platformController.upsertProfile);

// Takedown stats (before /:id to avoid route collision)
router.get('/takedowns/stats', verifyToken, platformController.getTakedownStats);

// Takedown list — platform sees own; admin/moderator sees all
router.get('/takedowns', verifyToken, platformController.listTakedowns);

// Individual takedown
router.get('/takedowns/:id', verifyToken, platformController.getTakedown);

// Submit a new takedown request
router.post('/takedowns', [requireRole('platform'), validateCreateTakedown], platformController.createTakedown);

// Platform withdraws their own pending request
router.patch('/takedowns/:id/withdraw', requireRole('platform'), platformController.withdrawTakedown);

// Admin: assign
router.patch('/takedowns/:id/assign', requireRole('admin'), platformController.assignTakedown);

// Admin: action or reject
router.patch('/takedowns/:id/review', [requireRole('admin'), validateReviewTakedown], platformController.reviewTakedown);

// URL lookup — platform and admin
router.get('/lookup', verifyToken, platformController.lookupUrl);

module.exports = router;
