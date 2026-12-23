const Cart = require('../models/Cart');
const Dish = require('../models/Dish');
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/AppError');
const { assertDishCompatibleWithProfile } = require('./dietary.service');

const restaurantFields = 'externalId name city cuisine isOpen';
const dishFields = 'externalId name price vegType jainFriendly spiceLevel allergens prepMinutes rating';

function emptyCart() {
  return { restaurant: null, items: [], subtotal: 0, total: 0 };
}

function populateCart(query) {
  return query
    .populate('restaurant', restaurantFields)
    .populate('items.dish', dishFields);
}

function getLineTotalInPaise(price, quantity) {
  const priceInPaise = Math.round(price * 100);
  const lineTotalInPaise = priceInPaise * quantity;
  if (!Number.isSafeInteger(priceInPaise) || !Number.isSafeInteger(lineTotalInPaise)) {
    throw new AppError('Cart quantity exceeds the supported total', 400);
  }
  return lineTotalInPaise;
}

function serializeCart(cart) {
  if (!cart) return emptyCart();
  if (!cart.restaurant) {
    throw new AppError('The cart restaurant is no longer available', 409);
  }

  let subtotalInPaise = 0;
  const items = cart.items.map((item) => {
    if (!item.dish) {
      throw new AppError('A cart item is no longer available', 409);
    }

    const unitPrice = Math.round(item.dish.price * 100) / 100;
    const lineTotalInPaise = getLineTotalInPaise(unitPrice, item.quantity);
    subtotalInPaise += lineTotalInPaise;
    if (!Number.isSafeInteger(subtotalInPaise)) {
      throw new AppError('Cart subtotal exceeds the supported total', 400);
    }

    return {
      itemId: item._id.toString(),
      dish: {
        id: item.dish.externalId,
        name: item.dish.name,
        price: unitPrice,
        vegType: item.dish.vegType,
        jainFriendly: item.dish.jainFriendly,
        spiceLevel: item.dish.spiceLevel,
        allergens: item.dish.allergens,
        prepMinutes: item.dish.prepMinutes,
        rating: item.dish.rating,
      },
      quantity: item.quantity,
      unitPrice,
      lineTotal: lineTotalInPaise / 100,
    };
  });
  const subtotal = subtotalInPaise / 100;

  return {
    id: cart._id.toString(),
    restaurant: {
      id: cart.restaurant.externalId,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      cuisine: cart.restaurant.cuisine,
      isOpen: cart.restaurant.isOpen,
    },
    items,
    subtotal,
    total: subtotal,
  };
}

async function getCart(userId) {
  const cart = await populateCart(Cart.findOne({ user: userId }));
  return serializeCart(cart);
}

async function getValidatedCart(userId, profile) {
  const cart = await getCart(userId);
  if (!cart.restaurant || cart.items.length === 0) {
    throw new AppError('The cart is empty', 400);
  }
  if (!cart.restaurant.isOpen) {
    throw new AppError('Restaurant is closed and cannot accept orders', 409);
  }
  for (const item of cart.items) {
    assertDishCompatibleWithProfile(item.dish, profile);
  }
  return cart;
}

async function findOpenRestaurant(dish) {
  const restaurant = await Restaurant.findById(dish.restaurant)
    .select('isOpen')
    .lean();
  if (!restaurant) {
    throw new AppError('Dish is no longer available', 404);
  }
  if (!restaurant.isOpen) {
    throw new AppError('Restaurant is closed and cannot accept cart items', 409);
  }
}

async function getAvailableDish(externalId, profile) {
  const dish = await Dish.findOne({ externalId })
    .select('_id restaurant price vegType jainFriendly allergens')
    .lean();
  if (!dish) throw new AppError('Dish not found', 404);
  if (profile) assertDishCompatibleWithProfile(dish, profile);
  await findOpenRestaurant(dish);
  return dish;
}

async function addCartItem(userId, { dishId, quantity }, profile) {
  const dish = await getAvailableDish(dishId, profile);
  getLineTotalInPaise(dish.price, quantity);
  let cart = await Cart.findOne({ user: userId });

  if (!cart) {
    try {
      cart = await Cart.create({
        user: userId,
        restaurant: dish.restaurant,
        items: [{ dish: dish._id, quantity }],
      });
      return { cart: serializeCart(await populateCart(Cart.findById(cart._id))), created: true };
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.user) throw error;
      cart = await Cart.findOne({ user: userId });
      if (!cart) throw error;
    }
  }

  if (!cart.restaurant.equals(dish.restaurant)) {
    throw new AppError('A cart can contain dishes from only one restaurant', 409);
  }

  const existingItem = cart.items.find((item) => item.dish.equals(dish._id));
  if (existingItem) {
    const nextQuantity = existingItem.quantity + quantity;
    if (!Number.isSafeInteger(nextQuantity)) {
      throw new AppError('The requested quantity is too large', 400);
    }
    getLineTotalInPaise(dish.price, nextQuantity);
    existingItem.quantity = nextQuantity;
  } else {
    cart.items.push({ dish: dish._id, quantity });
  }
  await cart.save();

  return {
    cart: serializeCart(await populateCart(Cart.findById(cart._id))),
    created: !existingItem,
  };
}

async function updateCartItem(userId, itemId, quantity) {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) throw new AppError('Cart item not found', 404);

  const item = cart.items.id(itemId);
  if (!item) throw new AppError('Cart item not found', 404);

  const dish = await Dish.findById(item.dish).select('_id restaurant price').lean();
  if (!dish) throw new AppError('Dish is no longer available', 409);
  await findOpenRestaurant(dish);

  getLineTotalInPaise(dish.price, quantity);
  item.quantity = quantity;
  await cart.save();
  return serializeCart(await populateCart(Cart.findById(cart._id)));
}

async function removeCartItem(userId, itemId) {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) throw new AppError('Cart item not found', 404);
  if (!cart.items.id(itemId)) throw new AppError('Cart item not found', 404);

  cart.items.pull({ _id: itemId });
  await cart.save();
  if (cart.items.length === 0) {
    await Cart.deleteOne({ _id: cart._id, user: userId, items: { $size: 0 } });
  }

  return getCart(userId);
}

module.exports = {
  addCartItem,
  getCart,
  getValidatedCart,
  removeCartItem,
  updateCartItem,
};
