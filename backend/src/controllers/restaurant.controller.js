const asyncHandler = require('../utils/asyncHandler');
const restaurantService = require('../services/restaurant.service');

const getRestaurants = asyncHandler(async (_req, res) => {
  const restaurants = await restaurantService.getRestaurants(res.locals.validatedQuery);
  return res.status(200).json({ success: true, data: restaurants });
});

const getRestaurant = asyncHandler(async (_req, res) => {
  const restaurant = await restaurantService.getRestaurant(
    res.locals.validatedParams.id,
    res.locals.validatedQuery,
  );
  return res.status(200).json({ success: true, data: restaurant });
});

const getRestaurantMenu = asyncHandler(async (_req, res) => {
  const menu = await restaurantService.getRestaurantMenu(
    res.locals.validatedParams.id,
    res.locals.validatedQuery,
  );
  return res.status(200).json({
    success: true,
    data: menu.items,
    meta: { restaurant: menu.restaurant, total: menu.items.length },
  });
});

module.exports = { getRestaurant, getRestaurantMenu, getRestaurants };
