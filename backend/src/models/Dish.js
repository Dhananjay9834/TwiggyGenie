const mongoose = require('mongoose');

const dishSchema = new mongoose.Schema(
  {
    externalId: { type: String, required: true, unique: true, trim: true },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    vegType: { type: String, enum: ['veg', 'egg', 'nonveg'], required: true },
    jainFriendly: { type: Boolean, required: true, default: false },
    spiceLevel: { type: Number, required: true, min: 0, max: 5 },
    allergens: {
      type: [{ type: String, trim: true }],
      required: true,
      validate: (allergens) =>
        Array.isArray(allergens) &&
        allergens.every((allergen) => typeof allergen === 'string' && allergen.length > 0),
    },
    price: { type: Number, required: true, min: 1 },
    prepMinutes: { type: Number, required: true, min: 1 },
    rating: { type: Number, required: true, min: 0, max: 5 },
  },
  { timestamps: true, strict: 'throw' },
);

dishSchema.index({ restaurant: 1, name: 1 });
dishSchema.index({ restaurant: 1, vegType: 1, spiceLevel: 1, price: 1 });
dishSchema.index({ name: 'text' });
dishSchema.index({ vegType: 1, jainFriendly: 1, spiceLevel: 1 });
dishSchema.index({ allergens: 1 });

module.exports = mongoose.models.Dish || mongoose.model('Dish', dishSchema);
