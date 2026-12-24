const asyncHandler = require('../utils/asyncHandler');
const orderService = require('../services/order.service');

const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrderFromCart(
    req.user._id,
    {
      diet: req.user.diet,
      allergens: req.user.allergens,
      defaultBudget: req.user.defaultBudget,
    },
    res.locals.validatedBody.deliveryAddress,
  );
  return res.status(201).json({ success: true, data: order });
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

module.exports = { cancelOrder, createOrder, getOrder, getOrders };
