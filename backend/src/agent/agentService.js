const { appendTurn, getConversation } = require('./conversationState');
const {
  cartSignature,
  formatCart,
  formatPreview,
  isExplicitConfirmation,
  publicPreview,
} = require('./confirmation');
const { invokeTool } = require('./toolSelection');
const { createIntentExtractor } = require('./intentExtraction');
const { cartResponse, confirmationResponse } = require('./responseGeneration');
const { DELIVERY_FEE_RUPEES } = require('../services/commerce.constants');

const dietRank = { nonveg: 0, eggetarian: 1, veg: 2, jain: 3 };
const allergenAliases = new Map([
  ['peanut', 'peanut'],
  ['peanuts', 'peanut'],
  ['groundnut', 'peanut'],
  ['groundnuts', 'peanut'],
]);

function compact(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null));
}

function queryMatchesDish(query, dish) {
  if (!query) return true;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const name = dish.name.toLowerCase();
  return words.every((word) => name.includes(word));
}

function mostRestrictiveDiet(first, second) {
  if (!first) return second;
  if (!second) return first;
  return dietRank[first] >= dietRank[second] ? first : second;
}

function normalizeAllergen(value) {
  const normalized = value.trim().toLowerCase();
  return allergenAliases.get(normalized) || normalized;
}

function mergeAllergens(...groups) {
  return [...new Set(groups.flat().filter(Boolean).map(normalizeAllergen))];
}

function dishMatches(dish, preferences, userAllergens) {
  if (
    dish.dietCompatible !== true ||
    dish.allergenInfoComplete !== true ||
    (dish.allergenWarnings || []).length > 0
  ) return false;
  const allergens = new Set((dish.allergens || []).map(normalizeAllergen));
  if (userAllergens.some((allergen) => allergens.has(allergen))) return false;
  if (preferences.budget !== null && dish.price > preferences.budget) return false;
  if (preferences.spiceMin !== null && dish.spiceLevel < preferences.spiceMin) return false;
  if (preferences.spiceMax !== null && dish.spiceLevel > preferences.spiceMax) return false;
  if (
    preferences.maxDeliveryEta !== null &&
    (!dish.deliveryEta || dish.deliveryEta.estimatedMinutes > preferences.maxDeliveryEta)
  ) return false;
  return true;
}

function currentPreferences(state, intent, profile) {
  const prior = state.preferences;
  const requestedDiet = intent.diet || prior.diet;
  const userAllergens = mergeAllergens(profile.allergens || [], prior.allergens || [], intent.allergens || []);
  const next = {
    city: intent.city || prior.city || profile.city || null,
    cuisine: intent.cuisine || prior.cuisine || null,
    diet: mostRestrictiveDiet(profile.diet, requestedDiet),
    budget: intent.budget ?? prior.budget ??
      (profile.defaultBudget > 0 ? profile.defaultBudget : null),
    maxDeliveryEta: intent.maxDeliveryEta ?? prior.maxDeliveryEta ?? null,
    deliveryLat: intent.deliveryLat ?? prior.deliveryLat ?? null,
    deliveryLng: intent.deliveryLng ?? prior.deliveryLng ?? null,
    spiceMin: intent.spiceMin ?? prior.spiceMin ?? null,
    spiceMax: intent.spiceMax ?? prior.spiceMax ?? null,
    allergens: userAllergens,
  };
  state.preferences = {
    ...next,
    allergens: userAllergens,
  };
  return { ...next, allergens: userAllergens };
}

function chooseDishTarget(cart, query, selectedDishId) {
  if (!cart.items.length) return null;
  if (query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = cart.items.filter(({ dish }) =>
      words.every((word) => dish.name.toLowerCase().includes(word)),
    );
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return 'ambiguous';
  }
  if (selectedDishId) {
    const selected = cart.items.find(({ dish }) => dish.id === selectedDishId);
    if (selected) return selected;
  }
  return cart.items.length === 1 ? cart.items[0] : 'ambiguous';
}

function missingLocation(preferences) {
  return preferences.maxDeliveryEta !== null &&
    (preferences.deliveryLat === null || preferences.deliveryLng === null);
}

function createAgentService({
  extractIntent = createIntentExtractor(),
  logger = console,
  stateProvider = getConversation,
} = {}) {
  async function tool(callTool, name, args = {}) {
    return invokeTool(callTool, name, args, logger);
  }

  async function findMenuCandidates(callTool, preferences, onlyRestaurantId = null, quantity = 1) {
    const dishBudget = preferences.budget === null
      ? undefined
      : Math.max(0, (preferences.budget - DELIVERY_FEE_RUPEES) / quantity);
    const searchArgs = compact({
      city: preferences.city || undefined,
      cuisine: preferences.cuisine || undefined,
      diet: preferences.diet || undefined,
      budget: dishBudget,
      maxDeliveryEta: preferences.maxDeliveryEta === null ? undefined : preferences.maxDeliveryEta,
      deliveryLat: preferences.deliveryLat === null ? undefined : preferences.deliveryLat,
      deliveryLng: preferences.deliveryLng === null ? undefined : preferences.deliveryLng,
    });
    const restaurants = onlyRestaurantId
      ? [{ id: onlyRestaurantId, name: null, rating: 0 }]
      : (await tool(callTool, 'search_restaurants', searchArgs)).restaurants;
    const results = [];
    for (const restaurant of restaurants.slice(0, 8)) {
      const menu = await tool(callTool, 'get_menu', compact({
        restaurantId: restaurant.id,
        city: preferences.city || undefined,
        cuisine: preferences.cuisine || undefined,
        diet: preferences.diet || undefined,
        budget: dishBudget,
        maxDeliveryEta: preferences.maxDeliveryEta === null ? undefined : preferences.maxDeliveryEta,
        deliveryLat: preferences.deliveryLat === null ? undefined : preferences.deliveryLat,
        deliveryLng: preferences.deliveryLng === null ? undefined : preferences.deliveryLng,
      }));
      const items = menu.items.filter((dish) =>
        dishMatches(dish, preferences, preferences.allergens),
      );
      for (const dish of items) results.push({ restaurant: menu.restaurant, dish });
    }
    return results.sort((a, b) =>
      a.dish.price - b.dish.price ||
      b.dish.rating - a.dish.rating ||
      a.restaurant.name.localeCompare(b.restaurant.name),
    );
  }

  async function makePreview(callTool, state) {
    const cart = await tool(callTool, 'view_cart');
    if (!cart.items.length) return { message: 'Your cart is empty; add a dish before previewing an order.', cart };
    const preview = await tool(callTool, 'preview_order');
    state.pendingConfirmation = {
      confirmationId: preview.confirmationId,
      snapshot: cartSignature(cart),
      constraints: JSON.stringify(state.preferences || {}),
      preview,
      highAmountStage: 0,
    };
    return confirmationResponse(preview);
  }

  async function handleConfirmation(message, callTool, state, profile) {
    if (!state.pendingConfirmation || !isExplicitConfirmation(message)) return null;
    const cart = await tool(callTool, 'view_cart');
    if (cartSignature(cart) !== state.pendingConfirmation.snapshot) {
      state.pendingConfirmation = null;
      const refreshed = await makePreview(callTool, state);
      return {
        ...refreshed,
        message: `The cart changed after the previous preview, so I refreshed it. Please review and confirm again.\n\n${refreshed.message}`,
      };
    }

    if (!profile.address?.trim()) {
      return {
        message: 'Please add a delivery address to your profile before I can place this order. Your confirmation is still saved.',
        preview: publicPreview(state.pendingConfirmation.preview),
      };
    }

    const order = await tool(callTool, 'place_order', {
      confirmationId: state.pendingConfirmation.confirmationId,
      confirmationStage: state.pendingConfirmation.highAmountStage === 0 ? 'first' : 'second',
    });
    if (order.confirmationRequired) {
      state.pendingConfirmation.highAmountStage = 1;
      return confirmationResponse(state.pendingConfirmation.preview, true);
    }
    state.pendingConfirmation = null;
    state.lastOrderId = order.orderId;
    return {
      message: `Order placed. Order ID: ${order.orderId}. Current status: ${order.status}.`,
      order,
    };
  }

  async function handleMessage({ userId, profile, conversationId, message, callTool }) {
    const state = stateProvider(userId, conversationId);
    const intent = await extractIntent(
      message,
      state.history.map(({ user }) => ({ user })),
    );
    if (
      intent.budget !== null &&
      profile.defaultBudget > 0 &&
      intent.budget > profile.defaultBudget
    ) {
      state.pendingConfirmation = null;
      const result = {
        conversationId: state.conversationId,
        message: `That budget exceeds your saved limit of ₹${profile.defaultBudget}. Please use that limit or update your profile budget first.`,
      };
      appendTurn(state, message, result.message);
      return result;
    }
    const preferences = currentPreferences(state, intent, profile);
    const restrictionsChanged = Boolean(
      state.pendingConfirmation &&
      state.pendingConfirmation.constraints !== JSON.stringify(state.preferences || {})
    );
    const cartEdit = ['change_quantity', 'remove_item', 'swap_item'].includes(intent.action);
    const replanning = cartEdit || intent.action === 'cheaper_options';
    if (restrictionsChanged && !replanning) {
      const cart = await tool(callTool, 'view_cart');
      state.pendingConfirmation = null;
      const result = {
        conversationId: state.conversationId,
        message: `Your dietary or delivery constraints changed after the preview, so I will not use that confirmation. Review the current cart and tell me what to change before I preview again.\n\n${formatCart(cart)}`,
        cart,
      };
      appendTurn(state, message, result.message);
      return result;
    }
    if (restrictionsChanged) state.pendingConfirmation = null;
    if (state.pendingConfirmation && intent.action === 'cheaper_options') {
      state.pendingConfirmation = null;
    }
    const confirmation = await handleConfirmation(message, callTool, state, profile);
    if (confirmation) {
      appendTurn(state, message, confirmation.message);
      return { conversationId: state.conversationId, ...confirmation };
    }

    const pending = state.pendingConfirmation;
    if (pending && !['change_quantity', 'remove_item', 'swap_item', 'cheaper_options', 'preview_order'].includes(intent.action)) {
      if (intent.action === 'track_order' || intent.action === 'cancel_order') {
        const result = await handleLifecycleAction(intent, callTool, state, message);
        return { conversationId: state.conversationId, ...result };
      }
      const result = {
        conversationId: state.conversationId,
        message: 'Your cart is still awaiting confirmation. Reply "confirm order" to place it, or tell me what to change.',
        preview: publicPreview(pending.preview),
      };
      appendTurn(state, message, result.message);
      return result;
    }

    let result;
    if (state.pendingRequest && intent.action === 'other') {
      const pendingRequest = state.pendingRequest;
      result = await orderSelectedDish(
        callTool,
        state,
        preferences,
        profile,
        pendingRequest.quantity,
        { dishQuery: pendingRequest.dishQuery },
      );
    } else if (intent.action === 'track_order' || intent.action === 'cancel_order') {
      result = await handleLifecycleAction(intent, callTool, state, message);
      return { conversationId: state.conversationId, ...result };
    } else if (intent.action === 'show_cart') {
      const cart = await tool(callTool, 'view_cart');
      result = cartResponse(cart);
    } else if (intent.action === 'preview_order') {
      result = await makePreview(callTool, state);
    } else if (intent.action === 'change_quantity') {
      result = await changeQuantity(intent, callTool, state);
    } else if (intent.action === 'remove_item') {
      result = await removeItem(intent, callTool, state);
    } else if (intent.action === 'swap_item') {
      result = await swapItem(intent, callTool, state, preferences);
    } else if (intent.action === 'cheaper_options') {
      result = await cheaperOptions(callTool, state, preferences);
    } else if (intent.action === 'order') {
      result = await orderSelectedDish(
        callTool,
        state,
        preferences,
        profile,
        intent.quantity || 1,
        intent,
      );
    } else {
      result = { message: 'Tell me what you would like to order, change, track, or cancel.' };
    }

    const cartChangedAfterPreview = state.pendingConfirmation &&
      result.cart &&
      cartSignature(result.cart) !== state.pendingConfirmation.snapshot;
    if (cartEdit && result.cart && (restrictionsChanged || cartChangedAfterPreview)) {
      state.pendingConfirmation = null;
      const refreshed = await makePreview(callTool, state);
      result = { ...refreshed, message: `I updated the cart and generated a fresh preview.\n\n${refreshed.message}` };
    }
    appendTurn(state, message, result.message);
    return { conversationId: state.conversationId, ...result };
  }

  async function orderSelectedDish(callTool, state, preferences, profile, quantity, intent = {}) {
    if (!profile.address?.trim()) {
      state.pendingRequest = { action: 'order', quantity, dishQuery: intent.dishQuery };
      return { message: 'Please add a delivery address to your profile before I search and prepare an order.' };
    }
    if (missingLocation(preferences)) {
      state.pendingRequest = { action: 'order', quantity, dishQuery: intent.dishQuery };
      return {
        message: 'To check that delivery arrives within your time limit, what are the delivery latitude and longitude?',
      };
    }
    if (!preferences.city) {
      state.pendingRequest = { action: 'order', quantity, dishQuery: intent.dishQuery };
      return { message: 'Which city should I search in?' };
    }
    state.pendingRequest = null;
    const candidates = await findMenuCandidates(callTool, preferences, null, quantity);
    if (!candidates.length) {
      return { message: 'I could not find a dish that meets all of your dietary, allergy, price, spice, and delivery constraints.' };
    }
    const matches = candidates.filter(({ dish }) => queryMatchesDish(intent.dishQuery, dish));
    if (!matches.length) {
      return { message: `I could not find a matching dish${intent.dishQuery ? ` for "${intent.dishQuery}"` : ''} that meets your restrictions.` };
    }
    const chosen = matches[0];
    await tool(callTool, 'add_to_cart', {
      dishId: chosen.dish.id,
      quantity,
      allergens: preferences.allergens,
      diet: preferences.diet,
      budgetLimit: preferences.budget === null ? undefined : preferences.budget,
    });
    state.selectedDishId = chosen.dish.id;
    state.availableOptions = [];
    return makePreview(callTool, state);
  }

  async function cheaperOptions(callTool, state, preferences) {
    if (missingLocation(preferences)) {
      return { message: 'To compare delivery times as well as prices, what are the delivery latitude and longitude?' };
    }
    if (!preferences.city) return { message: 'Which city should I search in?' };
    const cart = await tool(callTool, 'view_cart');
    const selected = cart.items.find(({ dish }) => dish.id === state.selectedDishId);
    const baselinePrice = selected
      ? selected.unitPrice
      : cart.items.length
        ? Math.min(...cart.items.map(({ unitPrice }) => unitPrice))
        : null;
    const options = (await findMenuCandidates(
      callTool,
      preferences,
      cart.restaurant?.id || null,
    )).filter(({ dish }) => baselinePrice === null || dish.price < baselinePrice);
    if (!options.length) return { message: 'I could not find cheaper dishes that satisfy your saved dietary restrictions and current constraints.' };
    const displayed = options.slice(0, 5);
    state.availableOptions = displayed.map(({ dish }) => ({ id: dish.id, name: dish.name }));
    const lines = displayed.map(({ restaurant, dish }) =>
      `- ${dish.name} at ${restaurant.name || cart.restaurant?.name}: ₹${dish.price}${dish.deliveryEta ? `, about ${dish.deliveryEta.estimatedMinutes} min` : ''}`,
    );
    return {
      message: `Here are the least expensive matching options:\n${lines.join('\n')}\nTell me which one you want; I have not changed your cart.`,
      options: displayed.map(({ restaurant, dish }) => ({
        restaurant: restaurant.name || cart.restaurant?.name,
        ...dish,
      })),
    };
  }

  async function changeQuantity(intent, callTool, state) {
    if (!intent.quantity) return { message: 'What quantity should I set?' };
    const cart = await tool(callTool, 'view_cart');
    const target = chooseDishTarget(cart, intent.dishQuery, state.selectedDishId);
    if (!target || target === 'ambiguous') {
      return { message: 'Which cart item should I change? Please name the dish.' };
    }
    const updated = await tool(callTool, 'add_to_cart', {
      dishId: target.dish.id,
      action: 'set_quantity',
      quantity: intent.quantity,
      allergens: state.preferences.allergens,
      diet: state.preferences.diet,
      budgetLimit: state.preferences.budget === null ? undefined : state.preferences.budget,
    });
    state.selectedDishId = target.dish.id;
    return cartResponse(updated.cart, `Set ${target.dish.name} to ${intent.quantity}.`);
  }

  async function removeItem(intent, callTool, state) {
    const cart = await tool(callTool, 'view_cart');
    const target = chooseDishTarget(cart, intent.dishQuery, state.selectedDishId);
    if (!target || target === 'ambiguous') {
      return { message: 'Which cart item should I remove? Please name the dish.' };
    }
    const updated = await tool(callTool, 'add_to_cart', {
      dishId: target.dish.id,
      action: 'remove',
    });
    state.selectedDishId = updated.cart.items.length === 1 ? updated.cart.items[0].dish.id : null;
    return cartResponse(updated.cart, `Removed ${target.dish.name}.`);
  }

  async function swapItem(intent, callTool, state, preferences) {
    const cart = await tool(callTool, 'view_cart');
    const target = chooseDishTarget(cart, intent.dishQuery, state.selectedDishId);
    if (!target || target === 'ambiguous') {
      return { message: 'Which cart item should I swap? Please name the dish.' };
    }
    if (!cart.restaurant) return { message: 'Your cart is empty, so there is nothing to swap.' };

    const swapPreferences = { ...preferences };
    if (swapPreferences.spiceMax === null) {
      swapPreferences.spiceMax = Math.max(0, target.dish.spiceLevel - 1);
    }
    swapPreferences.spiceMin = null;
    state.preferences.spiceMin = null;
    const candidates = await findMenuCandidates(
      callTool,
      swapPreferences,
      cart.restaurant.id,
      target.quantity,
    );
    const replacement = candidates.find(({ dish }) =>
      dish.id !== target.dish.id && queryMatchesDish(intent.replacementQuery, dish),
    );
    if (!replacement) {
      return { message: `I could not find a less-spicy replacement in ${cart.restaurant.name} that meets your dietary and allergen restrictions.` };
    }

    await tool(callTool, 'add_to_cart', {
      dishId: replacement.dish.id,
      quantity: target.quantity,
      allergens: swapPreferences.allergens,
      diet: swapPreferences.diet,
      budgetLimit: swapPreferences.budget === null ? undefined : swapPreferences.budget,
    });
    const updated = await tool(callTool, 'add_to_cart', {
      dishId: target.dish.id,
      action: 'remove',
    });
    state.selectedDishId = replacement.dish.id;
    return cartResponse(updated.cart, `Swapped ${target.dish.name} for ${replacement.dish.name}.`);
  }

  async function handleLifecycleAction(intent, callTool, state, message) {
    const orderId = intent.orderId || state.lastOrderId;
    if (!orderId) {
      const result = { message: 'Please provide the order ID you want me to track or cancel.' };
      appendTurn(state, message, result.message);
      return result;
    }
    const name = intent.action === 'track_order' ? 'track_order' : 'cancel_order';
    const order = await tool(callTool, name, { orderId });
    if (name === 'track_order') state.lastOrderId = order.orderId;
    const result = name === 'track_order'
      ? { message: `Order ${order.orderId} is ${order.status}.`, order }
      : { message: `Order ${order.orderId} is now ${order.status}.`, order };
    appendTurn(state, message, result.message);
    return result;
  }

  return { handleMessage };
}

module.exports = {
  createAgentService,
  currentPreferences,
  dishMatches,
  mergeAllergens,
  mostRestrictiveDiet,
};
