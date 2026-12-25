const asyncHandler = require('../utils/asyncHandler');
const orderService = require('../services/order.service');

function getUserProfile(user) {
  return {
    diet: user.diet,
    allergens: user.allergens,
    defaultBudget: user.defaultBudget,
  };
}

const previewOrder = asyncHandler(async (req, res) => {
  const preview = await orderService.previewOrder(
    req.user._id,
    getUserProfile(req.user),
  );
  return res.status(200).json({ success: true, data: preview });
});

const createOrder = asyncHandler(async (req, res) => {
  const result = await orderService.placeOrder(
    req.user._id,
    res.locals.validatedBody.confirmationId,
    getUserProfile(req.user),
    res.locals.validatedBody.deliveryAddress,
    res.locals.validatedBody.confirmationStage,
  );
  if ('confirmationRequired' in result) {
    return res.status(202).json({ success: true, data: result });
  }
  return res.status(201).json({ success: true, data: result });
});

const getOrders = asyncHandler(async (req, res) => {
  const orders = await orderService.getOrders(req.user._id);
  return res.status(200).json({ success: true, data: orders });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrder(
    req.user._id,
    res.locals.validatedParams.id,
  );
  return res.status(200).json({ success: true, data: order });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrder(
    req.user._id,
    res.locals.validatedParams.id,
  );
  return res.status(200).json({ success: true, data: order });
});

module.exports = { cancelOrder, createOrder, getOrder, getOrders, previewOrder };
