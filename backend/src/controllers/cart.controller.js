const asyncHandler = require('../utils/asyncHandler');
const cartService = require('../services/cart.service');

const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user._id);
  return res.status(200).json({ success: true, data: cart });
});

const addCartItem = asyncHandler(async (req, res) => {
  const result = await cartService.addCartItem(
    req.user._id,
    res.locals.validatedBody,
    {
      diet: req.user.diet,
      allergens: req.user.allergens,
      defaultBudget: req.user.defaultBudget,
    },
  );
  return res.status(result.created ? 201 : 200).json({
    success: true,
    data: result.cart,
  });
});

const updateCartItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateCartItem(
    req.user._id,
    res.locals.validatedParams.itemId,
    res.locals.validatedBody.quantity,
    {
      diet: req.user.diet,
      allergens: req.user.allergens,
      defaultBudget: req.user.defaultBudget,
    },
    res.locals.validatedBody.budgetLimit,
  );
  return res.status(200).json({ success: true, data: cart });
});

const removeCartItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCartItem(
    req.user._id,
    res.locals.validatedParams.itemId,
  );
  return res.status(200).json({ success: true, data: cart });
});

module.exports = { addCartItem, getCart, removeCartItem, updateCartItem };
