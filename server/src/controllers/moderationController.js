const moderationService = require('../services/moderationService');
const { success } = require('../utils/response');

// GET /api/v1/moderation/queue
const listPendingReports = async (req, res, next) => {
  try {
    const result = await moderationService.getPendingReports({
      page: req.query.page,
      limit: req.query.limit,
      priority: req.query.priority,
      category_id: req.query.category_id,
      platform: req.query.platform
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/reports/:reportId
const getReportDetails = async (req, res, next) => {
  try {
    const details = await moderationService.getReportDetails(req.params.reportId);
    return success(res, details);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/moderation/decisions
const createDecision = async (req, res, next) => {
  try {
    const { report_id, decision_type, reasoning, evidence_reviewed, action_taken, execute } = req.body || {};
    const decision = await moderationService.createDecision({
      moderatorId: req.user.id,
      reportId: report_id,
      decisionType: decision_type,
      reasoning,
      evidenceReviewed: evidence_reviewed,
      actionTaken: action_taken,
      execute: !!execute
    });
    return success(res, { decision }, 201, 'Decision created');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/moderation/decisions/:decisionId/execute
const executeDecision = async (req, res, next) => {
  try {
    const { action_taken } = req.body || {};
    const executed = await moderationService.executeDecision(
      req.params.decisionId,
      req.user.id,
      action_taken
    );
    return success(res, { decision: executed }, 200, 'Decision executed');
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/moderation/evidence-requests
const createEvidenceRequest = async (req, res, next) => {
  try {
    const { report_id, request_type, request_details } = req.body || {};
    const request = await moderationService.createEvidenceRequest({
      moderatorId: req.user.id,
      reportId: report_id,
      requestType: request_type,
      requestDetails: request_details
    });
    return success(res, { request }, 201, 'Evidence request created');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/moderation/evidence-requests/:requestId/respond
const respondToRequest = async (req, res, next) => {
  try {
    const { response_text, status } = req.body || {};
    const updated = await moderationService.respondToEvidenceRequest({
      requestId: req.params.requestId,
      userId: req.user.id,
      responseText: response_text,
      status: status || 'fulfilled'
    });
    return success(res, { request: updated }, 200, 'Response submitted');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/decisions
const listDecisions = async (req, res, next) => {
  try {
    // Admin can see all; moderator sees own only
    const isAdmin = req.user.role === 'admin';
    const result = await moderationService.listDecisions({
      moderatorId: isAdmin && req.query.moderator_id ? req.query.moderator_id : (isAdmin ? undefined : req.user.id),
      decisionStatus: req.query.decision_status,
      decisionType: req.query.decision_type,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/evidence-requests
const listEvidenceRequests = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const result = await moderationService.listEvidenceRequests({
      moderatorId: isAdmin && req.query.moderator_id ? req.query.moderator_id : (isAdmin ? undefined : req.user.id),
      status: req.query.status,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/evidence-requests/my — requests on the caller's own reports
const listMyEvidenceRequests = async (req, res, next) => {
  try {
    const requests = await moderationService.listRequestsForUser(req.user.id, {
      reportId: req.query.report_id,
      status: req.query.status
    });
    return success(res, { requests });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/reports/:reportId/history
const getDecisionHistory = async (req, res, next) => {
  try {
    const history = await moderationService.getDecisionHistory(req.params.reportId);
    return success(res, { history });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/moderation/stats
const getStats = async (req, res, next) => {
  try {
    // Admin with ?moderator_id=... gets that moderator's stats; otherwise own stats
    const isAdmin = req.user.role === 'admin';
    const targetId = isAdmin && req.query.moderator_id ? req.query.moderator_id : (isAdmin ? undefined : req.user.id);
    const stats = await moderationService.getModeratorStats(targetId);
    return success(res, { stats });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listPendingReports,
  getReportDetails,
  createDecision,
  executeDecision,
  createEvidenceRequest,
  respondToRequest,
  listDecisions,
  listEvidenceRequests,
  listMyEvidenceRequests,
  getDecisionHistory,
  getStats
};
