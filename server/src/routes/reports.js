const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const multer = require('multer');

const reportController = require('../controllers/reportController');
const { verifyToken, requireRole, optionalAuth } = require('../middleware/auth');
const { validateSubmitReport } = require('../middleware/validate');

// Separate, stricter limiter for report submission: 10 per hour per
// authenticated user (falls back to IP for unauthenticated calls —
// verifyToken runs first, so req.user is populated when it applies).
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => (req.user && req.user.id) || req.ip,
  standardHeaders: true
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

// Public category list — must be registered BEFORE /:id
router.get('/categories', reportController.getCategories);

// Public transparency stats — no auth required
router.get('/stats', reportController.getTransparencyStats);

// Submit a report (auth + rate limited + validated)
router.post('/', [verifyToken, reportLimiter, validateSubmitReport], reportController.submitReport);

// Listing: anonymous or scope=public → public transparency feed;
// admin/moderator → all reports; otherwise the caller's own reports
router.get('/', optionalAuth, reportController.getReports);

// Single report: owner or staff only
router.get('/:id', verifyToken, reportController.getReportById);

// Status transitions: staff only
router.patch(
  '/:id/status',
  requireRole('admin', 'moderator'),
  reportController.updateReportStatus
);

// Evidence upload: reporter only, max 5 files per request
router.post(
  '/:id/evidence',
  verifyToken,
  upload.array('files', 5),
  reportController.uploadEvidence
);

module.exports = router;
