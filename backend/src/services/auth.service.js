const { randomBytes, randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { createAccessToken } = require('../utils/accessToken');

const publicFields = 'name email address city diet allergens defaultBudget createdAt';

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    address: user.address,
    city: user.city,
    diet: user.diet,
    allergens: user.allergens,
    defaultBudget: user.defaultBudget,
    createdAt: user.createdAt,
  };
}

async function createUser(profile, password) {
  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  const user = await User.create({ ...profile, passwordHash });

  return {
    user: toPublicUser(user),
    token: createAccessToken(user._id),
  };
}

async function signup(input) {
  const { password, ...profile } = input;
  return createUser(profile, password);
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user._id),
  };
}

async function createEvalToken({ diet, allergens, city, budget }) {
  const password = randomBytes(48).toString('base64url');
  const user = await User.create({
    name: 'Twiggy Genie Evaluation',
    email: `eval-${randomUUID()}@twiggy-genie.invalid`,
    passwordHash: await bcrypt.hash(password, env.bcryptRounds),
    address: '',
    city,
    diet,
    allergens,
    defaultBudget: budget,
  });

  return createAccessToken(user._id);
}

async function getProfile(userId) {
  const user = await User.findById(userId).select(publicFields);
  if (!user) {
    throw new AppError('Authenticated user no longer exists', 401);
  }

  return toPublicUser(user);
}

async function updateProfile(userId, updates) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  ).select(publicFields);

  if (!user) {
    throw new AppError('Authenticated user no longer exists', 401);
  }

  return toPublicUser(user);
}

module.exports = { signup, login, createEvalToken, getProfile, updateProfile };
