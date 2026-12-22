const { Router } = require('express');
const {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItem,
} = require('../controllers/cart.controller');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const {
  addCartItemSchema,
  cartItemParamsSchema,
  updateCartItemSchema,
} = require('../validators/commerce.validator');

const router = Router();

router.use(authenticate);
router.get('/', getCart);
router.post('/items', validateRequest(addCartItemSchema), addCartItem);
router.put(
  '/items/:itemId',
  validateRequest(cartItemParamsSchema, 'params'),
  validateRequest(updateCartItemSchema),
  updateCartItem,
);
router.delete(
  '/items/:itemId',
  validateRequest(cartItemParamsSchema, 'params'),
  removeCartItem,
);

module.exports = router;
