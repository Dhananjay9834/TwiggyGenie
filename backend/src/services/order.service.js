const { createHash, randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const cartService = require('./cart.service');
const orderStatusSimulator = require('./orderStatusSimulator.service');
const { DELIVERY_FEE_RUPEES } = require('./commerce.constants');

const PREVIEW_TTL_MINUTES = 10;
const HIGH_VALUE_CONFIRMATION_THRESHOLD = 2000;
const lifecycleTransitions = new Map([
  ['PLACED', 'ACCEPTED'],
  ['ACCEPTED', 'PREPARING'],
  ['PREPARING', 'OUT_FOR_DELIVERY'],
  ['OUT_FOR_DELIVERY', 'DELIVERED'],
]);

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

function createCartSnapshot(cart) {
  return {
    restaurant: {
      id: cart.restaurant.id,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      cuisine: cart.restaurant.cuisine,
    },
    items: cart.items
      .map((item) => ({
        dishId: item.dish.id,
        name: item.dish.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        vegType: item.dish.vegType,
        jainFriendly: item.dish.jainFriendly,
        allergens: [...item.dish.allergens].sort(),
        prepMinutes: item.dish.prepMinutes,
        rating: item.dish.rating,
      }))
      .sort((left, right) => left.dishId.localeCompare(right.dishId)),
    subtotal: cart.subtotal,
    budgetLimit: cart.budgetLimit,
  };
}

function serializeOrder(order) {
  return {
    orderId: order._id.toString(),
    status: order.status,
    restaurant: order.cartSnapshot.restaurant,
    items: order.cartSnapshot.items,
    deliveryAddress: order.deliveryAddressSnapshot,
    subtotal: order.cartSnapshot.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    createdAt: order.createdAt,
    placedAt: order.placedAt,
    cancelledAt: order.cancelledAt,
  };
}

function validateDeliveryAddress(deliveryAddress) {
  if (typeof deliveryAddress !== 'string' || deliveryAddress.trim().length === 0) {
    throw new AppError('A delivery address is required', 400);
  }
  if (deliveryAddress.trim().length > 500) {
    throw new AppError('Delivery address must be 500 characters or fewer', 400);
  }
  return deliveryAddress.trim();
}

async function getCurrentSnapshot(userId, profile) {
  const cart = await cartService.getValidatedCart(userId, profile);
  const snapshot = createCartSnapshot(cart);
  return { cart, snapshot, snapshotHash: hashValue(JSON.stringify(snapshot)) };
}

async function createOrderFromCart(userId, profile, deliveryAddress) {
  await Order.init();
  const addressSnapshot = validateDeliveryAddress(deliveryAddress);
  const { snapshot, snapshotHash } = await getCurrentSnapshot(userId, profile);
  const total = snapshot.subtotal + DELIVERY_FEE_RUPEES;
  if (total > HIGH_VALUE_CONFIRMATION_THRESHOLD) {
    throw new AppError(
      'Orders above ₹2,000 must be previewed and confirmed twice through the MCP order flow',
      409,
    );
  }
  const confirmationId = randomBytes(32).toString('base64url');
  const now = new Date();
  const order = await Order.create({
    user: userId,
    confirmationIdHash: hashValue(confirmationId),
    cartSnapshotHash: snapshotHash,
    cartSnapshot: snapshot,
    deliveryAddressSnapshot: addressSnapshot,
    expiresAt: new Date(now.getTime() + PREVIEW_TTL_MINUTES * 60 * 1000),
    consumedAt: now,
    status: 'PLACED',
    deliveryFee: DELIVERY_FEE_RUPEES,
    total,
    placedAt: now,
  });

  orderStatusSimulator.scheduleOrderProgress(order._id);
  return serializeOrder(order);
}

async function previewOrder(userId, profile) {
  await Order.init();
  const { snapshot, snapshotHash } = await getCurrentSnapshot(userId, profile);
  const confirmationId = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PREVIEW_TTL_MINUTES * 60 * 1000);
  const deliveryFee = DELIVERY_FEE_RUPEES;
  const total = snapshot.subtotal + deliveryFee;

  await Order.create({
    user: userId,
    confirmationIdHash: hashValue(confirmationId),
    cartSnapshotHash: snapshotHash,
    cartSnapshot: snapshot,
    expiresAt,
    consumedAt: null,
    status: 'previewed',
    confirmationStage: 'awaiting_first',
    deliveryFee,
    total,
  });

  return {
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    restaurant: snapshot.restaurant,
    items: snapshot.items,
    subtotal: snapshot.subtotal,
    deliveryFee,
    total,
  };
}

function invalidConfirmationError() {
  return new AppError(
    'Order confirmation is invalid, expired, already used, or belongs to another user',
    409,
  );
}

async function placeOrder(
  userId,
  confirmationId,
  profile,
  deliveryAddress,
  confirmationStage = 'first',
) {
  if (!['first', 'second'].includes(confirmationStage)) {
    throw new AppError('Order confirmation stage is invalid', 400);
  }
  const confirmationIdHash = hashValue(confirmationId);
  const now = new Date();
  const addressSnapshot = validateDeliveryAddress(deliveryAddress);
  const preview = await Order.findOne({
    confirmationIdHash,
    user: userId,
    status: 'previewed',
    consumedAt: null,
    expiresAt: { $gt: now },
  })
    .select('+confirmationIdHash')
    .lean();
  if (!preview) throw invalidConfirmationError();

  const { snapshot, snapshotHash } = await getCurrentSnapshot(userId, profile);
  const expectedTotal = snapshot.subtotal + DELIVERY_FEE_RUPEES;
  if (
    snapshotHash !== preview.cartSnapshotHash ||
    expectedTotal !== preview.total ||
    DELIVERY_FEE_RUPEES !== preview.deliveryFee
  ) {
    throw new AppError('Cart or final price changed after preview; create a new preview', 409);
  }

  const isHighValue = preview.total > HIGH_VALUE_CONFIRMATION_THRESHOLD;
  const storedConfirmationStage = preview.confirmationStage || 'awaiting_first';
  if (isHighValue && confirmationStage === 'first') {
    if (storedConfirmationStage === 'awaiting_second') {
      return { confirmationRequired: true, total: preview.total };
    }
    const advancedPreview = await Order.findOneAndUpdate(
      {
        _id: preview._id,
        user: userId,
        confirmationIdHash,
        cartSnapshotHash: snapshotHash,
        status: 'previewed',
        consumedAt: null,
        expiresAt: { $gt: now },
        confirmationStage: 'awaiting_first',
      },
      { $set: { confirmationStage: 'awaiting_second' } },
      { returnDocument: 'after' },
    ).lean();
    if (!advancedPreview) throw invalidConfirmationError();
    return { confirmationRequired: true, total: preview.total };
  }
  if (isHighValue && storedConfirmationStage !== 'awaiting_second') {
    throw new AppError('A first confirmation is required before the second confirmation', 409);
  }
  if (!isHighValue && confirmationStage !== 'first') {
    throw new AppError('This order does not require a second confirmation', 409);
  }

  const requiredStoredStage = isHighValue ? 'awaiting_second' : 'awaiting_first';
  const order = await Order.findOneAndUpdate(
    {
      _id: preview._id,
      user: userId,
      confirmationIdHash,
      cartSnapshotHash: snapshotHash,
      status: 'previewed',
      consumedAt: null,
      expiresAt: { $gt: now },
      confirmationStage: requiredStoredStage,
    },
    {
      $set: {
        status: 'PLACED',
        consumedAt: now,
        placedAt: now,
        deliveryAddressSnapshot: addressSnapshot,
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!order) throw invalidConfirmationError();
  orderStatusSimulator.scheduleOrderProgress(order._id);
  return serializeOrder(order);
}

async function getOrders(userId) {
  const orders = await Order.find({
    user: userId,
    status: { $ne: 'previewed' },
  })
    .sort({ createdAt: -1 })
    .lean();
  return orders.map(serializeOrder);
}

async function getOrder(userId, orderId) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError('Order not found', 404);
  const order = await Order.findOne({
    _id: orderId,
    user: userId,
    status: { $ne: 'previewed' },
  }).lean();
  if (!order) throw new AppError('Order not found', 404);
  return serializeOrder(order);
}

async function trackOrder(userId, orderId) {
  return getOrder(userId, orderId);
}

async function cancelOrder(userId, orderId) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError('Order not found', 404);
  const now = new Date();
  const order = await Order.findOneAndUpdate(
    { _id: orderId, user: userId, status: 'PLACED' },
    { $set: { status: 'CANCELLED', cancelledAt: now } },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  if (order) {
    orderStatusSimulator.stopOrderProgress(order._id);
    return serializeOrder(order);
  }

  const existingOrder = await Order.findOne({
    _id: orderId,
    user: userId,
    status: { $ne: 'previewed' },
  })
    .select('status')
    .lean();
  if (!existingOrder) throw new AppError('Order not found', 404);
  throw new AppError(`Order cannot be cancelled while status is "${existingOrder.status}"`, 409);
}

async function updateOrderStatus(orderId, status) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError('Order not found', 404);
  const currentOrder = await Order.findById(orderId).select('status').lean();
  if (!currentOrder) throw new AppError('Order not found', 404);

  if (lifecycleTransitions.get(currentOrder.status) !== status) {
    throw new AppError(
      `Invalid order status transition from "${currentOrder.status}" to "${status}"`,
      409,
    );
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: orderId, status: currentOrder.status },
    { $set: { status } },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  if (!updatedOrder) throw new AppError('Order status changed concurrently', 409);
  return serializeOrder(updatedOrder);
}

module.exports = {
  cancelOrder,
  createOrderFromCart,
  getOrder,
  getOrders,
  placeOrder,
  previewOrder,
  trackOrder,
  updateOrderStatus,
};
