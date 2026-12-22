const jwt = require('jsonwebtoken');
const env = require('../config/env');

const issuer = 'twiggy-genie-api';
const audience = 'twiggy-genie';

function createAccessToken(userId) {
  const subject = userId.toString();
  return jwt.sign({ userId: subject }, env.jwtSecret, {
    algorithm: 'HS256',
    subject,
    issuer,
    audience,
    expiresIn: env.jwtExpiresIn,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256'],
    issuer,
    audience,
  });
}

module.exports = { createAccessToken, verifyAccessToken };
