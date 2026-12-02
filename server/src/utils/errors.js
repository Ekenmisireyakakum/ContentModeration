class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

const badRequest = (msg) => new AppError(msg, 400, 'BAD_REQUEST');
const unauthorized = (msg) => new AppError(msg, 401, 'UNAUTHORIZED');
const forbidden = (msg) => new AppError(msg, 403, 'FORBIDDEN');
const notFound = (msg) => new AppError(msg, 404, 'NOT_FOUND');
const conflict = (msg) => new AppError(msg, 409, 'CONFLICT');
const internal = (msg) => new AppError(msg, 500, 'INTERNAL_ERROR');

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, internal };
