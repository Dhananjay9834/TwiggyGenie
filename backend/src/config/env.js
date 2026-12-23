const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*(s|m|h|d)$/, 'JWT_EXPIRES_IN must be a positive s/m/h/d duration')
    .default('1h'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
  ORDER_STATUS_DELAY_MS: z.coerce.number().int().min(1).max(3600000).default(60000),
  ENABLE_EVAL_TOKEN: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

module.exports = Object.freeze({
  nodeEnv: result.data.NODE_ENV,
  port: result.data.PORT,
  mongoUri: result.data.MONGODB_URI,
  clientOrigins: result.data.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
  jwtSecret: result.data.JWT_SECRET,
  jwtExpiresIn: result.data.JWT_EXPIRES_IN,
  bcryptRounds: result.data.BCRYPT_ROUNDS,
  orderStatusDelayMs: result.data.ORDER_STATUS_DELAY_MS,
  enableEvalToken: result.data.ENABLE_EVAL_TOKEN,
});
