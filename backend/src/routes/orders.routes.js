const { Router } = require('express');
const {
  cancelOrder,
  createOrder,
  getOrder,
  getOrders,
} = require('../controllers/orders.controller');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const {
  createOrderSchema,
  orderParamsSchema,
} = require('../validators/commerce.validator');

const router = Router();

router.use(authenticate);
router.get('/', getOrders);
router.post('/', validateRequest(createOrderSchema), createOrder);
router.get(
  '/:id',
  validateRequest(orderParamsSchema, 'params'),
  getOrder,
);
router.post(
  '/:id/cancel',
  validateRequest(orderParamsSchema, 'params'),
  cancelOrder,
);

module.exports = router;
