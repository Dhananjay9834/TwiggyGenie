const { z } = require('zod');

const restaurantRecordSchema = z
  .object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1).max(120),
    city: z.string().trim().min(1).max(60),
    cuisine: z.string().trim().min(1).max(60),
    description: z.string().max(2000),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    rating: z.number().min(0).max(5),
    open_hours: z.string().trim().min(1).max(32),
    is_open: z.boolean(),
    price_band: z.number().int().min(1).max(4),
  })
  .strict();

const dishRecordSchema = z
  .object({
    id: z.string().trim().min(1),
    restaurant_id: z.string().trim().min(1),
    name: z.string().trim().min(1).max(120),
    veg_type: z.enum(['veg', 'egg', 'nonveg']),
    jain_friendly: z.boolean(),
    spice_level: z.number().int().min(0).max(5),
    allergens: z.array(z.string().trim().min(1)),
    price: z.number().positive(),
    prep_minutes: z.number().int().positive(),
    rating: z.number().min(0).max(5),
  })
  .strict();

module.exports = { restaurantRecordSchema, dishRecordSchema };
