const { z } = require('zod');

const coordinateFields = {
  deliveryLat: z.coerce.number().min(-90).max(90).optional(),
  deliveryLng: z.coerce.number().min(-180).max(180).optional(),
};

const restaurantSearchSchema = z
  .object({
    city: z.string().trim().min(1).max(60).optional(),
    cuisine: z.string().trim().min(1).max(60).optional(),
    vegetarian: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
    budget: z.coerce.number().min(0).max(1000000).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    maxDeliveryEta: z.coerce.number().int().min(1).max(1440).optional(),
    spiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    ...coordinateFields,
  })
  .strict()
  .superRefine((query, context) => {
    const hasLatitude = query.deliveryLat !== undefined;
    const hasLongitude = query.deliveryLng !== undefined;

    if (hasLatitude !== hasLongitude) {
      context.addIssue({
        code: 'custom',
        message: 'deliveryLat and deliveryLng must be provided together',
      });
    }
    if (query.maxDeliveryEta !== undefined && !hasLatitude) {
      context.addIssue({
        code: 'custom',
        message: 'delivery coordinates are required for maxDeliveryEta',
      });
    }
  });

const restaurantParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
});

const cartItemParamsSchema = z.object({
  itemId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid cart item ID'),
});

const addCartItemSchema = z
  .object({
    dishId: z.string().trim().min(1).max(64),
    quantity: z.number().int().positive().refine(Number.isSafeInteger),
    budgetLimit: z.number().finite().min(0).max(1000000).optional(),
  })
  .strict();

const updateCartItemSchema = z
  .object({
    quantity: z.number().int().positive().refine(Number.isSafeInteger),
    budgetLimit: z.number().finite().min(0).max(1000000).optional(),
  })
  .strict();

const createOrderPreviewSchema = z.object({}).strict();

const createOrderSchema = z
  .object({
    confirmationId: z.string().min(40).max(100),
    deliveryAddress: z.string().trim().min(1).max(500),
    confirmationStage: z.enum(['first', 'second']).default('first'),
  })
  .strict();

const orderParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid order ID'),
});

module.exports = {
  addCartItemSchema,
  cartItemParamsSchema,
  createOrderSchema,
  createOrderPreviewSchema,
  orderParamsSchema,
  restaurantParamsSchema,
  restaurantSearchSchema,
  updateCartItemSchema,
};
