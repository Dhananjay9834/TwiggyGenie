const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const { clearAccessTokenCookie, setAccessTokenCookie } = require('../utils/authCookie');

const signup = asyncHandler(async (req, res) => {
  const { user, token } = await authService.signup(res.locals.validatedRequest);
  setAccessTokenCookie(res, token);
  return res.status(201).json({ success: true, data: { user } });
});

const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(res.locals.validatedRequest);
  setAccessTokenCookie(res, token);
  return res.status(200).json({ success: true, data: { user } });
});

function logout(_req, res) {
  clearAccessTokenCookie(res);
  return res.status(200).json({ success: true });
}

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user._id);
  return res.status(200).json({ success: true, data: { user } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(
    req.user._id,
    res.locals.validatedRequest,
  );
  return res.status(200).json({ success: true, data: { user } });
});

module.exports = { signup, login, logout, getMe, updateProfile };
