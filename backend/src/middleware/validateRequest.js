const AppError = require('../utils/AppError');

function validateRequest(schema, source = 'body') {
  return function validate(req, res, next) {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(new AppError('Request validation failed', 400));
    }

    const localName = `validated${source[0].toUpperCase()}${source.slice(1)}`;
    res.locals[localName] = result.data;
    res.locals.validatedRequest = result.data;
    return next();
  };
}

module.exports = validateRequest;
