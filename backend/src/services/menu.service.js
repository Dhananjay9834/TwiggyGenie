const path = require('node:path');
const { z } = require('zod');
const {
  dishRecordSchema,
  restaurantRecordSchema,
} = require('../validators/menu.validator');

const datasetDirectory = path.resolve(__dirname, '../../../data/twiggy_genie_v1');
const restaurants = z.array(restaurantRecordSchema).parse(
  require(path.join(datasetDirectory, 'restaurants.json')),
);
const dishes = z.array(dishRecordSchema).parse(
  require(path.join(datasetDirectory, 'dishes.json')),
);

const restaurantById = new Map(restaurants.map((restaurant) => [restaurant.id, restaurant]));
const dishesByRestaurant = new Map();

for (const dish of dishes) {
  if (!restaurantById.has(dish.restaurant_id)) {
    throw new Error(`Catalog dish ${dish.id} references an unknown restaurant`);
  }

  const restaurantDishes = dishesByRestaurant.get(dish.restaurant_id) ?? [];
  restaurantDishes.push(dish);
  dishesByRestaurant.set(dish.restaurant_id, restaurantDishes);
}

function getMenu({ city, cuisine, search, vegetarian, limit, offset }) {
  const cityRestaurants = restaurants.filter(
    (restaurant) =>
      restaurant.is_open && restaurant.city.toLowerCase() === city.toLowerCase(),
  );
  const categories = [...new Set(cityRestaurants.map(({ cuisine: name }) => name))].sort();
  const normalizedSearch = search.toLowerCase();
  const filteredDishes = [];

  for (let dishIndex = 0; ; dishIndex += 1) {
    let foundDishAtIndex = false;

    for (const restaurant of cityRestaurants) {
      const dish = dishesByRestaurant.get(restaurant.id)?.[dishIndex];

      if (!dish) {
        continue;
      }

      foundDishAtIndex = true;

      if (cuisine && restaurant.cuisine.toLowerCase() !== cuisine.toLowerCase()) {
        continue;
      }
      if (vegetarian === true && dish.veg_type !== 'veg') {
        continue;
      }
      if (
        normalizedSearch &&
        !`${dish.name} ${restaurant.name} ${restaurant.cuisine}`
          .toLowerCase()
          .includes(normalizedSearch)
      ) {
        continue;
      }

      filteredDishes.push({
        id: dish.id,
        name: dish.name,
        price: dish.price,
        vegType: dish.veg_type,
        jainFriendly: dish.jain_friendly,
        spiceLevel: dish.spice_level,
        prepMinutes: dish.prep_minutes,
        rating: dish.rating,
        restaurant: {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
        },
      });
    }

    if (!foundDishAtIndex) {
      break;
    }
  }

  return {
    items: filteredDishes.slice(offset, offset + limit),
    total: filteredDishes.length,
    categories,
    cities: [...new Set(restaurants.map(({ city: name }) => name))].sort(),
  };
}

function getCatalogSummary() {
  return {
    restaurants: restaurants.length,
    dishes: dishes.length,
    cities: [...new Set(restaurants.map(({ city }) => city))].sort(),
  };
}

module.exports = { getMenu, getCatalogSummary };
