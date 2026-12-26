const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CLIENT_ORIGIN: z.string().min(1, 'CLIENT_ORIGIN is required').default('http://localhost:5173'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  TWIGGY_MCP_URL: z.string().optional(),
  MCP_HOST: z.string().optional(),
  MCP_ALLOWED_HOSTS: z.string().optional(),
  MCP_ALLOWED_ORIGINS: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*(s|m|h|d)$/, 'JWT_EXPIRES_IN must be a positive s/m/h/d duration')
    .default('1h'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
  ORDER_STATUS_DELAY_MS: z.coerce.number().int().min(1).max(3600000).default(60000),
  ENABLE_EVAL_TOKEN: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
});

const result = envSchema
  .superRefine((data, context) => {
    if (data.NODE_ENV === 'production') {
      const origins = data.CLIENT_ORIGIN.split(',').map((origin) => origin.trim());
      if (origins.some((origin) => origin === 'http://localhost:5173')) {
        context.addIssue({
          code: 'custom',
          path: ['CLIENT_ORIGIN'],
          message: 'localhost is not allowed in production',
        });
      }
      if (data.COOKIE_SAME_SITE === 'none' && !origins.length) {
        context.addIssue({
          code: 'custom',
          path: ['COOKIE_SAME_SITE'],
          message: 'COOKIE_SAME_SITE=none requires an explicit cross-origin setup',
        });
      }
      if (!data.MCP_ALLOWED_HOSTS?.trim()) {
        context.addIssue({
          code: 'custom',
          path: ['MCP_ALLOWED_HOSTS'],
          message: 'MCP_ALLOWED_HOSTS is required in production',
        });
      }
    }
  })
  .safeParse(process.env);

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
  cookieSameSite: result.data.COOKIE_SAME_SITE,
  geminiApiKey: result.data.GEMINI_API_KEY,
  geminiModel: result.data.GEMINI_MODEL,
  twiggyMcpUrl: result.data.TWIGGY_MCP_URL,
  jwtSecret: result.data.JWT_SECRET,
  jwtExpiresIn: result.data.JWT_EXPIRES_IN,
  bcryptRounds: result.data.BCRYPT_ROUNDS,
  orderStatusDelayMs: result.data.ORDER_STATUS_DELAY_MS,
  enableEvalToken: result.data.ENABLE_EVAL_TOKEN,
});
