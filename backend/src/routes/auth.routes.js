const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  getMe,
  login,
  logout,
  signup,
  updateProfile,
} = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const {
  loginSchema,
  profileSchema,
  signupSchema,
} = require('../validators/auth.validator');

const router = Router();
const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req, res) {
    return res.status(429).json({
      success: false,
      error: { message: 'Too many requests; try again later' },
    });
  },
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req, res) {
    return res.status(429).json({
      success: false,
      error: { message: 'Too many requests; try again later' },
    });
  },
});

router.post('/signup', signupLimiter, validateRequest(signupSchema), signup);
router.post('/login', loginLimiter, validateRequest(loginSchema), login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, validateRequest(profileSchema), updateProfile);

module.exports = router;
