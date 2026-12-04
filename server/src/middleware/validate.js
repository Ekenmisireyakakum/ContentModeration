const { badRequest } = require('../utils/errors');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = ['user', 'reviewer', 'platform'];
const VALID_CONTENT_TYPES = ['url', 'account', 'post', 'other'];

const collect = (details) => {
  const err = badRequest('Validation failed');
  err.details = details;
  return err;
};

const validateRegister = (req, res, next) => {
  const { fullName, email, password, role } = req.body || {};
  const details = [];

  if (typeof fullName !== 'string' || fullName.trim() === '') {
    details.push('fullName is required and must be a non-empty string');
  }
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    details.push('email must be a valid email address');
  }
  if (typeof password !== 'string' || password.length < 8) {
    details.push('password is required and must be at least 8 characters');
  }
  if (!VALID_ROLES.includes(role)) {
    details.push('role must be one of: user, reviewer, platform');
  }

  if (details.length > 0) {
    return next(collect(details));
  }
  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  const details = [];

  if (typeof email !== 'string' || email.trim() === '') {
    details.push('email is required');
  }
  if (typeof password !== 'string' || password === '') {
    details.push('password is required');
  }

  if (details.length > 0) {
    return next(collect(details));
  }
  next();
};

const validateSubmitReport = (req, res, next) => {
  const { content_type, content_url, category_id, description } = req.body || {};
  const details = [];

  if (!VALID_CONTENT_TYPES.includes(content_type)) {
    details.push('content_type must be one of: url, account, post, other');
  }
  if (typeof content_url !== 'string' || content_url.trim() === '') {
    details.push('content_url is required and must be a non-empty string');
  }
  if (typeof category_id !== 'string' || !UUID_REGEX.test(category_id)) {
    details.push('category_id must be a valid UUID');
  }
  if (typeof description !== 'string' || description.length < 10 || description.length > 2000) {
    details.push('description is required and must be 10-2000 characters');
  }

  if (details.length > 0) {
    return next(collect(details));
  }
  next();
};

const VALID_REVIEW_DECISIONS = ['escalate', 'needs_more_info', 'reject', 'approve'];
const VALID_RATINGS = ['helpful', 'not_helpful'];
const VALID_APPLICATION_DECISIONS = ['approved', 'rejected'];

const VALID_DECISION_TYPES = ['remove_content', 'warn_user', 'suspend_user', 'ban_user', 'no_action', 'request_more_info'];
const VALID_REQUEST_TYPES = ['additional_evidence', 'clarification', 'platform_data', 'expert_opinion'];
const VALID_RESPONSE_STATUSES = ['fulfilled', 'declined'];

const validateSubmitReview = (req, res, next) => {
  const { report_id, decision, confidence, notes } = req.body || {};
  const details = [];

  if (typeof report_id !== 'string' || !UUID_REGEX.test(report_id)) {
    details.push('report_id must be a valid UUID');
  }
  if (!VALID_REVIEW_DECISIONS.includes(decision)) {
    details.push('decision must be one of: escalate, needs_more_info, reject, approve');
  }
  if (confidence !== undefined && confidence !== null) {
    const c = parseInt(confidence, 10);
    if (isNaN(c) || c < 1 || c > 5) {
      details.push('confidence must be an integer between 1 and 5');
    }
  }
  if (notes !== undefined && notes !== null) {
    if (typeof notes !== 'string' || notes.length > 2000) {
      details.push('notes must be a string of at most 2000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateCreateNote = (req, res, next) => {
  const { report_id, content, sources } = req.body || {};
  const details = [];

  if (typeof report_id !== 'string' || !UUID_REGEX.test(report_id)) {
    details.push('report_id must be a valid UUID');
  }
  if (typeof content !== 'string' || content.length < 10 || content.length > 2000) {
    details.push('content is required and must be 10-2000 characters');
  }
  if (sources !== undefined && sources !== null) {
    if (typeof sources !== 'string' || sources.length > 1000) {
      details.push('sources must be a string of at most 1000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateUpdateNote = (req, res, next) => {
  const { content, sources } = req.body || {};
  const details = [];

  if (content === undefined && sources === undefined) {
    details.push('at least one of content or sources must be provided');
  }
  if (content !== undefined) {
    if (typeof content !== 'string' || content.length < 10 || content.length > 2000) {
      details.push('content must be 10-2000 characters');
    }
  }
  if (sources !== undefined && sources !== null) {
    if (typeof sources !== 'string' || sources.length > 1000) {
      details.push('sources must be a string of at most 1000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateRateNote = (req, res, next) => {
  const { rating } = req.body || {};
  const details = [];

  if (!VALID_RATINGS.includes(rating)) {
    details.push('rating must be one of: helpful, not_helpful');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateSubmitApplication = (req, res, next) => {
  const { motivation, specializations } = req.body || {};
  const details = [];

  if (typeof motivation !== 'string' || motivation.trim().length === 0) {
    details.push('motivation is required and must be a non-empty string');
  }
  if (specializations !== undefined && !Array.isArray(specializations)) {
    details.push('specializations must be an array');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateProcessApplication = (req, res, next) => {
  const { decision, notes } = req.body || {};
  const details = [];

  if (!VALID_APPLICATION_DECISIONS.includes(decision)) {
    details.push('decision must be one of: approved, rejected');
  }
  if (notes !== undefined && notes !== null) {
    if (typeof notes !== 'string' || notes.length > 1000) {
      details.push('notes must be a string of at most 1000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const VALID_TAKEDOWN_REASONS = ['copyright', 'misinformation', 'hate_speech', 'harassment', 'spam', 'illegal_content', 'other'];
const VALID_PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const VALID_TAKEDOWN_OUTCOMES = ['actioned', 'rejected'];

const validatePlatformProfile = (req, res, next) => {
  const { organisation_name, platform_name } = req.body || {};
  const details = [];

  if (typeof organisation_name !== 'string' || organisation_name.trim().length === 0) {
    details.push('organisation_name is required');
  }
  if (typeof platform_name !== 'string' || platform_name.trim().length === 0) {
    details.push('platform_name is required');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateCreateTakedown = (req, res, next) => {
  const { content_url, platform_name, reason, description, priority } = req.body || {};
  const details = [];

  if (typeof content_url !== 'string' || content_url.trim().length === 0) {
    details.push('content_url is required');
  }
  if (typeof platform_name !== 'string' || platform_name.trim().length === 0) {
    details.push('platform_name is required');
  }
  if (!VALID_TAKEDOWN_REASONS.includes(reason)) {
    details.push('reason must be one of: ' + VALID_TAKEDOWN_REASONS.join(', '));
  }
  if (typeof description !== 'string' || description.trim().length < 10 || description.length > 3000) {
    details.push('description is required and must be 10–3000 characters');
  }
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    details.push('priority must be one of: low, normal, high, urgent');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateReviewTakedown = (req, res, next) => {
  const { outcome, admin_notes } = req.body || {};
  const details = [];

  if (!VALID_TAKEDOWN_OUTCOMES.includes(outcome)) {
    details.push('outcome must be "actioned" or "rejected"');
  }
  if (admin_notes !== undefined && admin_notes !== null) {
    if (typeof admin_notes !== 'string' || admin_notes.length > 3000) {
      details.push('admin_notes must be a string of at most 3000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateCreateAppeal = (req, res, next) => {
  const { report_id, grounds } = req.body || {};
  const details = [];

  if (typeof report_id !== 'string' || !UUID_REGEX.test(report_id)) {
    details.push('report_id must be a valid UUID');
  }
  if (typeof grounds !== 'string' || grounds.trim().length < 10 || grounds.length > 3000) {
    details.push('grounds is required and must be 10–3000 characters');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateResolveAppeal = (req, res, next) => {
  const { outcome, reviewer_notes } = req.body || {};
  const details = [];

  if (!['upheld', 'denied'].includes(outcome)) {
    details.push('outcome must be "upheld" or "denied"');
  }
  if (reviewer_notes !== undefined && reviewer_notes !== null) {
    if (typeof reviewer_notes !== 'string' || reviewer_notes.length > 3000) {
      details.push('reviewer_notes must be a string of at most 3000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateCreateDecision = (req, res, next) => {
  const { report_id, decision_type, reasoning, evidence_reviewed, action_taken, execute } = req.body || {};
  const details = [];

  if (typeof report_id !== 'string' || !UUID_REGEX.test(report_id)) {
    details.push('report_id must be a valid UUID');
  }
  if (!VALID_DECISION_TYPES.includes(decision_type)) {
    details.push('decision_type must be one of: remove_content, warn_user, suspend_user, ban_user, no_action, request_more_info');
  }
  if (typeof reasoning !== 'string' || reasoning.trim().length < 10 || reasoning.length > 4000) {
    details.push('reasoning is required and must be 10-4000 characters');
  }
  if (evidence_reviewed !== undefined && evidence_reviewed !== null) {
    if (!Array.isArray(evidence_reviewed) || evidence_reviewed.some((e) => typeof e !== 'string')) {
      details.push('evidence_reviewed must be an array of strings');
    }
  }
  if (action_taken !== undefined && action_taken !== null) {
    if (typeof action_taken !== 'string' || action_taken.length > 2000) {
      details.push('action_taken must be a string of at most 2000 characters');
    }
  }
  if (execute !== undefined && typeof execute !== 'boolean') {
    details.push('execute must be a boolean');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateExecuteDecision = (req, res, next) => {
  const { action_taken } = req.body || {};
  const details = [];

  if (action_taken !== undefined && action_taken !== null) {
    if (typeof action_taken !== 'string' || action_taken.length > 2000) {
      details.push('action_taken must be a string of at most 2000 characters');
    }
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateEvidenceRequest = (req, res, next) => {
  const { report_id, request_type, request_details } = req.body || {};
  const details = [];

  if (typeof report_id !== 'string' || !UUID_REGEX.test(report_id)) {
    details.push('report_id must be a valid UUID');
  }
  if (!VALID_REQUEST_TYPES.includes(request_type)) {
    details.push('request_type must be one of: additional_evidence, clarification, platform_data, expert_opinion');
  }
  if (typeof request_details !== 'string' || request_details.trim().length < 10 || request_details.length > 2000) {
    details.push('request_details is required and must be 10-2000 characters');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

const validateRespondToRequest = (req, res, next) => {
  const { response_text, status } = req.body || {};
  const details = [];

  if (typeof response_text !== 'string' || response_text.trim().length < 5 || response_text.length > 2000) {
    details.push('response_text is required and must be 5-2000 characters');
  }
  if (status !== undefined && !VALID_RESPONSE_STATUSES.includes(status)) {
    details.push('status must be one of: fulfilled, declined');
  }

  if (details.length > 0) return next(collect(details));
  next();
};

module.exports = {
  validateRegister,
  validateLogin,
  validateSubmitReport,
  validateSubmitReview,
  validateCreateNote,
  validateUpdateNote,
  validateRateNote,
  validateSubmitApplication,
  validateProcessApplication,
  validateCreateDecision,
  validateExecuteDecision,
  validateEvidenceRequest,
  validateRespondToRequest,
  validateCreateAppeal,
  validateResolveAppeal,
  validatePlatformProfile,
  validateCreateTakedown,
  validateReviewTakedown
};
