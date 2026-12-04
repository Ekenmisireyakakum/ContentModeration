const appealService = require('../services/appealService');
const { success } = require('../utils/response');

// POST /api/v1/appeals
const createAppeal = async (req, res, next) => {
  try {
    const { report_id, decision_id, grounds, additional_evidence } = req.body || {};
    const appeal = await appealService.createAppeal({
      appellantId: req.user.id,
      reportId: report_id,
      decisionId: decision_id,
      grounds,
      additionalEvidence: additional_evidence
    });
    return success(res, { appeal }, 201, 'Appeal filed successfully');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appeals — reporter: own; admin/moderator: all
const listAppeals = async (req, res, next) => {
  try {
    const isStaff = ['admin', 'moderator'].includes(req.user.role);
    const result = await appealService.listAppeals({
      appellantId: isStaff ? (req.query.appellant_id || undefined) : req.user.id,
      status: req.query.status || undefined,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appeals/:appealId
const getAppeal = async (req, res, next) => {
  try {
    const data = await appealService.getAppealById(
      req.params.appealId,
      req.user.id,
      req.user.role
    );
    return success(res, data);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appeals/:appealId/assign  (admin)
const assignAppeal = async (req, res, next) => {
  try {
    const appeal = await appealService.assignAppeal(req.params.appealId, req.user.id);
    return success(res, { appeal }, 200, 'Appeal assigned');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appeals/:appealId/resolve  (admin)
const resolveAppeal = async (req, res, next) => {
  try {
    const { outcome, reviewer_notes } = req.body || {};
    const appeal = await appealService.resolveAppeal(req.params.appealId, req.user.id, {
      outcome,
      reviewerNotes: reviewer_notes
    });
    return success(res, { appeal }, 200, `Appeal ${outcome}`);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appeals/:appealId/withdraw  (reporter)
const withdrawAppeal = async (req, res, next) => {
  try {
    const appeal = await appealService.withdrawAppeal(req.params.appealId, req.user.id);
    return success(res, { appeal }, 200, 'Appeal withdrawn');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appeals/stats  (admin)
const getStats = async (req, res, next) => {
  try {
    const stats = await appealService.getAppealStats();
    return success(res, { stats });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createAppeal,
  listAppeals,
  getAppeal,
  assignAppeal,
  resolveAppeal,
  withdrawAppeal,
  getStats
};
