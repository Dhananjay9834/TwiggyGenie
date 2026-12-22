const { z } = require('zod');

const dietSchema = z.enum(['veg', 'nonveg', 'jain', 'eggetarian']);
const emailSchema = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((email) => email.toLowerCase());
const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
    message: 'Password must be at most 72 bytes',
  });
const allergensSchema = z
  .array(z.string().trim().min(1).max(80).transform((allergen) => allergen.toLowerCase()))
  .max(50)
  .refine((allergens) => new Set(allergens).size === allergens.length, {
    message: 'Allergens must be unique',
  });
const budgetSchema = z.number().finite().min(0).max(1000000);

const signupSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: emailSchema,
    password: passwordSchema,
    address: z.string().trim().max(500).default(''),
    city: z.string().trim().min(1).max(60),
    diet: dietSchema.default('veg'),
    allergens: allergensSchema.default([]),
    defaultBudget: budgetSchema.default(0),
  })
  .strict();

const loginSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    address: z.string().trim().max(500).optional(),
    city: z.string().trim().min(1).max(60).optional(),
    diet: dietSchema.optional(),
    allergens: allergensSchema.optional(),
    defaultBudget: budgetSchema.optional(),
  })
  .strict()
  .refine((profile) => Object.keys(profile).length > 0, {
    message: 'Provide at least one profile field to update',
  });

const evalTokenSchema = z
  .object({
    diet: dietSchema,
    allergens: allergensSchema,
    city: z.string().trim().min(1).max(60),
    budget: budgetSchema,
  })
  .strict();

module.exports = { signupSchema, loginSchema, profileSchema, evalTokenSchema };
