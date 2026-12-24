const mongoose = require('mongoose');

const restaurantSnapshotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    cuisine: { type: String, required: true },
  },
  { _id: false },
);

const orderItemSnapshotSchema = new mongoose.Schema(
  {
    dishId: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    vegType: { type: String, enum: ['veg', 'egg', 'nonveg'], required: true },
    jainFriendly: { type: Boolean, required: true },
    allergens: { type: [{ type: String }], default: [] },
    prepMinutes: { type: Number, required: true, min: 1 },
    rating: { type: Number, required: true, min: 0, max: 5 },
  },
  { _id: false },
);

const cartSnapshotSchema = new mongoose.Schema(
  {
    restaurant: { type: restaurantSnapshotSchema, required: true },
    items: { type: [orderItemSnapshotSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    budgetLimit: { type: Number, min: 0 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    confirmationIdHash: { type: String, required: true, unique: true, select: false },
    cartSnapshotHash: { type: String, required: true },
    cartSnapshot: { type: cartSnapshotSchema, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: [
        'previewed',
        'PLACED',
        'ACCEPTED',
        'PREPARING',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'CANCELLED',
      ],
      required: true,
      default: 'previewed',
    },
    confirmationStage: {
      type: String,
      enum: ['awaiting_first', 'awaiting_second'],
      default: 'awaiting_first',
      required: true,
    },
    deliveryAddressSnapshot: {
      type: String,
      trim: true,
      maxlength: 500,
      required() {
        return this.status !== 'previewed';
      },
    },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    placedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true, strict: 'throw' },
);

orderSchema.index({ user: 1, status: 1, createdAt: -1 });
orderSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
