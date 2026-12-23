const Dish = require('../models/Dish');
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/AppError');
const { calculateDeliveryEta } = require('../utils/deliveryEta');

function toRestaurantResponse(restaurant, matchingDishCount, deliveryEta) {
  return {
    id: restaurant.externalId,
    name: restaurant.name,
    city: restaurant.city,
    cuisine: restaurant.cuisine,
    description: restaurant.description,
    location: { lat: restaurant.lat, lng: restaurant.lng },
    rating: restaurant.rating,
    openingHours: restaurant.openHours,
    isOpen: restaurant.isOpen,
    priceBand: restaurant.priceBand,
    matchingDishCount,
    deliveryEta,
  };
}

function matchesRestaurantFilters(restaurant, filters) {
  return (
    (!filters.city || restaurant.city === filters.city) &&
    (!filters.cuisine || restaurant.cuisine === filters.cuisine) &&
    (filters.minRating === undefined || restaurant.rating >= filters.minRating)
  );
}

function createRestaurantFilter(filters) {
  const query = {};
  if (filters.city) query.city = filters.city;
  if (filters.cuisine) query.cuisine = filters.cuisine;
  if (filters.minRating !== undefined) query.rating = { $gte: filters.minRating };
  return query;
}

function createDishFilter(restaurantIds, filters) {
  const query = { restaurant: { $in: restaurantIds } };
  if (filters.diet === 'veg' || filters.vegetarian === true) query.vegType = 'veg';
  if (filters.diet === 'jain') {
    query.vegType = 'veg';
    query.jainFriendly = true;
  }
  if (filters.diet === 'eggetarian') query.vegType = { $in: ['veg', 'egg'] };
  if (filters.budget !== undefined) query.price = { $lte: filters.budget };
  if (filters.spiceLevel !== undefined) query.spiceLevel = filters.spiceLevel;
  if (filters.allergens?.length) {
    query.allergens = { $nin: filters.allergens.map((allergen) => allergen.toLowerCase()) };
  }
  return query;
}

function getDishDeliveryEta(dish, restaurant, filters) {
  if (filters.deliveryLat === undefined) return null;
  return calculateDeliveryEta({
    restaurant,
    prepMinutes: dish.prepMinutes,
    deliveryLat: filters.deliveryLat,
    deliveryLng: filters.deliveryLng,
  });
}

async function findMatchingDishes(restaurant, filters) {
  const dishes = await Dish.find(createDishFilter([restaurant._id], filters))
    .sort({ name: 1 })
    .lean();

  return dishes
    .map((dish) => ({
      dish,
      deliveryEta: getDishDeliveryEta(dish, restaurant, filters),
    }))
    .filter(
      ({ deliveryEta }) =>
        filters.maxDeliveryEta === undefined ||
        deliveryEta.estimatedMinutes <= filters.maxDeliveryEta,
    );
}

function toDishResponse(dish, deliveryEta) {
  return {
    id: dish.externalId,
    name: dish.name,
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel,
    allergens: dish.allergens,
    price: dish.price,
    prepMinutes: dish.prepMinutes,
    rating: dish.rating,
    deliveryEta,
  };
}

async function getRestaurants(filters) {
  const restaurants = await Restaurant.find(createRestaurantFilter(filters))
    .sort({ rating: -1, name: 1 })
    .lean();
  if (restaurants.length === 0) return [];

  const candidateDishes = await Dish.find(
    createDishFilter(
      restaurants.map(({ _id }) => _id),
      filters,
    ),
  )
    .select('restaurant prepMinutes')
    .lean();
  const restaurantById = new Map(
    restaurants.map((restaurant) => [restaurant._id.toString(), restaurant]),
  );
  const matchesByRestaurant = new Map();

  for (const dish of candidateDishes) {
    const restaurant = restaurantById.get(dish.restaurant.toString());
    const deliveryEta = getDishDeliveryEta(dish, restaurant, filters);
    if (
      filters.maxDeliveryEta !== undefined &&
      deliveryEta.estimatedMinutes > filters.maxDeliveryEta
    ) {
      continue;
    }

    const matches = matchesByRestaurant.get(restaurant._id.toString()) ?? [];
    matches.push(deliveryEta);
    matchesByRestaurant.set(restaurant._id.toString(), matches);
  }

  return restaurants
    .filter((restaurant) => matchesByRestaurant.has(restaurant._id.toString()))
    .map((restaurant) => {
      const deliveryEtas = matchesByRestaurant.get(restaurant._id.toString());
      const fastestEta = deliveryEtas
        .filter(Boolean)
        .sort((left, right) => left.estimatedMinutes - right.estimatedMinutes)[0] ?? null;

      return toRestaurantResponse(restaurant, deliveryEtas.length, fastestEta);
    });
}

async function getRestaurant(id, filters) {
  const restaurant = await Restaurant.findOne({ externalId: id }).lean();
  if (!restaurant || !matchesRestaurantFilters(restaurant, filters)) {
    throw new AppError('Restaurant not found', 404);
  }

  const matchingDishes = await findMatchingDishes(restaurant, filters);
  const fastestEta = matchingDishes
    .map(({ deliveryEta }) => deliveryEta)
    .filter(Boolean)
    .sort((left, right) => left.estimatedMinutes - right.estimatedMinutes)[0] ?? null;

  if (filters.maxDeliveryEta !== undefined && matchingDishes.length === 0) {
    throw new AppError('Restaurant not found', 404);
  }

  return toRestaurantResponse(restaurant, matchingDishes.length, fastestEta);
}

async function getRestaurantMenu(id, filters) {
  const restaurant = await Restaurant.findOne({ externalId: id }).lean();
  if (!restaurant || !matchesRestaurantFilters(restaurant, filters)) {
    throw new AppError('Restaurant not found', 404);
  }

  const matchingDishes = await findMatchingDishes(restaurant, filters);
  return {
    restaurant: toRestaurantResponse(
      restaurant,
      matchingDishes.length,
      matchingDishes
        .map(({ deliveryEta }) => deliveryEta)
        .filter(Boolean)
        .sort((left, right) => left.estimatedMinutes - right.estimatedMinutes)[0] ?? null,
    ),
    items: matchingDishes.map(({ dish, deliveryEta }) =>
      toDishResponse(dish, deliveryEta),
    ),
  };
}

module.exports = { getRestaurant, getRestaurantMenu, getRestaurants };
