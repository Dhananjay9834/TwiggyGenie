const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

const signup = asyncHandler(async (req, res) => {
  const data = await authService.signup(res.locals.validatedRequest);
  return res.status(201).json({ success: true, data });
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(res.locals.validatedRequest);
  return res.status(200).json({ success: true, data });
});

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

module.exports = { signup, login, getMe, updateProfile };
