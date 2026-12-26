const env = require('../config/env');

const ACCESS_COOKIE = 'twiggy_access';
const unitMilliseconds = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

function accessTokenCookieOptions() {
  const match = env.jwtExpiresIn.match(/^([1-9]\d*)(s|m|h|d)$/);
  const maxAge = match
    ? Number(match[1]) * unitMilliseconds[match[2]]
    : undefined;
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.cookieSameSite,
    path: '/api',
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

function getAccessTokenCookie(req) {
  const cookieHeader = req.get('cookie') || '';
  for (const part of cookieHeader.split(';')) {
    const [name, ...valueParts] = part.trim().split('=');
    if (name !== ACCESS_COOKIE) continue;
    try {
      return decodeURIComponent(valueParts.join('='));
    } catch {
      return null;
    }
  }
  return null;
}

function setAccessTokenCookie(res, token) {
  res.cookie(ACCESS_COOKIE, token, accessTokenCookieOptions());
}

function clearAccessTokenCookie(res) {
  const { httpOnly, secure, sameSite, path } = accessTokenCookieOptions();
  res.clearCookie(ACCESS_COOKIE, { httpOnly, secure, sameSite, path });
}

module.exports = {
  clearAccessTokenCookie,
  getAccessTokenCookie,
  setAccessTokenCookie,
};
