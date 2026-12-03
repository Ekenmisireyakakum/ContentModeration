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

module.exports = {
  validateRegister,
  validateLogin,
  validateSubmitReport,
  validateSubmitReview,
  validateCreateNote,
  validateUpdateNote,
  validateRateNote,
  validateSubmitApplication,
  validateProcessApplication
};
