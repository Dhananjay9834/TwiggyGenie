const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createEvalToken } = require('../controllers/eval.controller');
const validateRequest = require('../middleware/validateRequest');
const { evalTokenSchema } = require('../validators/auth.validator');

const router = Router();
const evalTokenLimiter = rateLimit({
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

router.post('/token', evalTokenLimiter, validateRequest(evalTokenSchema), createEvalToken);

module.exports = router;
