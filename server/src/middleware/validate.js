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

module.exports = { validateRegister, validateLogin, validateSubmitReport };
