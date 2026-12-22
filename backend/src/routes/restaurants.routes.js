const { Router } = require('express');
const {
  getRestaurant,
  getRestaurantMenu,
  getRestaurants,
} = require('../controllers/restaurant.controller');
const validateRequest = require('../middleware/validateRequest');
const {
  restaurantParamsSchema,
  restaurantSearchSchema,
} = require('../validators/commerce.validator');

const router = Router();

router.get('/', validateRequest(restaurantSearchSchema, 'query'), getRestaurants);
router.get(
  '/:id/menu',
  validateRequest(restaurantParamsSchema, 'params'),
  validateRequest(restaurantSearchSchema, 'query'),
  getRestaurantMenu,
);
router.get(
  '/:id',
  validateRequest(restaurantParamsSchema, 'params'),
  validateRequest(restaurantSearchSchema, 'query'),
  getRestaurant,
);

module.exports = router;
