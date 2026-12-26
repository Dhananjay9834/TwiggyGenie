const cors = require('cors');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');
const env = require('./config/env');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');
const apiRoutes = require('./routes/api.routes');

const app = express();
const mcpRouter = express.Router();

app.disable('x-powered-by');
if (env.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_req, res) {
      return res.status(429).json({
        success: false,
        error: { message: 'Too many requests; try again later' },
      });
    },
  }),
);

app.use('/api', apiRoutes);
app.use(mcpRouter);
app.use(notFound);
app.use(errorHandler);

Object.defineProperty(app, 'mcpRouter', { value: mcpRouter });

module.exports = app;
