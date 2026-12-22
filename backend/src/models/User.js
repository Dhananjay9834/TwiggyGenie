const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    address: { type: String, trim: true, maxlength: 500, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    diet: {
      type: String,
      enum: ['veg', 'nonveg', 'jain', 'eggetarian'],
      required: true,
      default: 'veg',
    },
    allergens: {
      type: [{ type: String, trim: true, maxlength: 80 }],
      default: [],
    },
    defaultBudget: { type: Number, min: 0, max: 1000000, default: 0 },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { strict: 'throw', versionKey: false },
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
