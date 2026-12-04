const express = require('express');
const router = express.Router();

const moderationController = require('../controllers/moderationController');
const { requireRole, verifyToken } = require('../middleware/auth');
const {
  validateCreateDecision,
  validateExecuteDecision,
  validateEvidenceRequest,
  validateRespondToRequest
} = require('../middleware/validate');

// GET /api/v1/moderation/queue — reports escalated to awaiting_moderator
router.get('/queue', requireRole('moderator', 'admin'), moderationController.listPendingReports);

// GET /api/v1/moderation/decisions — decision list (moderator sees own; admin sees all)
router.get('/decisions', requireRole('moderator', 'admin'), moderationController.listDecisions);

// GET /api/v1/moderation/evidence-requests — request list
router.get('/evidence-requests', requireRole('moderator', 'admin'), moderationController.listEvidenceRequests);

// GET /api/v1/moderation/evidence-requests/my — requests on the caller's own reports
router.get('/evidence-requests/my', verifyToken, moderationController.listMyEvidenceRequests);

// GET /api/v1/moderation/stats — moderator stats
router.get('/stats', requireRole('moderator', 'admin'), moderationController.getStats);

// GET /api/v1/moderation/reports/:reportId — full report details for moderation
router.get('/reports/:reportId', requireRole('moderator', 'admin'), moderationController.getReportDetails);

// GET /api/v1/moderation/reports/:reportId/history — decision audit history
router.get('/reports/:reportId/history', requireRole('moderator', 'admin'), moderationController.getDecisionHistory);

// POST /api/v1/moderation/decisions — create a decision
router.post('/decisions', [requireRole('moderator', 'admin'), validateCreateDecision], moderationController.createDecision);

// PATCH /api/v1/moderation/decisions/:decisionId/execute — execute a pending decision
router.patch('/decisions/:decisionId/execute', [requireRole('moderator', 'admin'), validateExecuteDecision], moderationController.executeDecision);

// POST /api/v1/moderation/evidence-requests — request more info from the reporter
router.post('/evidence-requests', [requireRole('moderator', 'admin'), validateEvidenceRequest], moderationController.createEvidenceRequest);

// PATCH /api/v1/moderation/evidence-requests/:requestId/respond — reporter responds
router.patch('/evidence-requests/:requestId/respond', [verifyToken, validateRespondToRequest], moderationController.respondToRequest);

module.exports = router;
