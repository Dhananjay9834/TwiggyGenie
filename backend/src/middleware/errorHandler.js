function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const duplicateEmail = error.code === 11000 && error.keyPattern?.email;
  const statusCode = duplicateEmail
    ? 409
    : Number.isInteger(error.statusCode)
      ? error.statusCode
      : 500;
  const message = duplicateEmail
    ? 'An account with this email already exists'
    : error.publicMessage === true
      ? error.message
      : statusCode >= 500
        ? 'An unexpected server error occurred'
        : error.message;

  if (statusCode >= 500) {
    console.error('Twiggy Genie request failed', {
      method: req.method,
      path: req.originalUrl?.split('?')[0],
      statusCode,
      name: error.name,
      message: error.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : error.stack,
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      message,
    },
    ...(Array.isArray(res.locals?.toolTrace)
      ? { toolTrace: res.locals.toolTrace }
      : {}),
  });
}

module.exports = errorHandler;
