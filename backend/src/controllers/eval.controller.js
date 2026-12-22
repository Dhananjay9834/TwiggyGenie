const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const authService = require('../services/auth.service');

const createEvalToken = asyncHandler(async (req, res) => {
  if (env.nodeEnv === 'production' && !env.enableEvalToken) {
    throw new AppError('Not found', 404);
  }

  const token = await authService.createEvalToken(res.locals.validatedRequest);
  return res.status(201).json({ token });
});

module.exports = { createEvalToken };
