const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/accessToken');

const authenticatedUserFields = 'name email address city diet allergens defaultBudget createdAt';

async function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    return next(new AppError('Bearer token is required', 401));
  }

  let payload;
  try {
    payload = verifyAccessToken(match[1]);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.NotBeforeError) {
      return next(new AppError('Invalid or expired bearer token', 401));
    }

    return next(error);
  }

  if (
    typeof payload.sub !== 'string' ||
    payload.userId !== payload.sub ||
    !mongoose.isValidObjectId(payload.sub)
  ) {
    return next(new AppError('Invalid or expired bearer token', 401));
  }

  const user = await User.findById(payload.sub).select(authenticatedUserFields);
  if (!user) {
    return next(new AppError('Invalid or expired bearer token', 401));
  }

  req.user = user;
  return next();
}

module.exports = authenticate;
