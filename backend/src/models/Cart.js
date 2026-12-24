const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    dish: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Dish',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
  },
  { _id: true },
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
    },
    budgetLimit: { type: Number, min: 0 },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true, strict: 'throw' },
);

module.exports = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
