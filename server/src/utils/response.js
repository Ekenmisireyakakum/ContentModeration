// Standard JSON response helpers

const success = (res, data, statusCode = 200, message = 'OK') => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

const error = (res, err) => {
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error',
    code: err.code || 'INTERNAL_ERROR'
  });
};

module.exports = { success, error };
