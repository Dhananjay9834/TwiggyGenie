const { z } = require('zod');
const { restaurantRecordSchema, dishRecordSchema } = require('./catalog.validator');

const menuQuerySchema = z.object({
  city: z.string().trim().min(1).max(60).default('Bengaluru'),
  cuisine: z.string().trim().min(1).max(60).optional(),
  search: z.string().trim().max(100).default(''),
  vegetarian: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  limit: z.coerce.number().int().min(1).max(24).default(12),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});

module.exports = { menuQuerySchema, restaurantRecordSchema, dishRecordSchema };
