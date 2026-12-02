const { badRequest } = require('../utils/errors');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['user', 'reviewer', 'platform'];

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

module.exports = { validateRegister, validateLogin };
