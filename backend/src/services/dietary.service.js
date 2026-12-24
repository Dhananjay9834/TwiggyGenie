const AppError = require('../utils/AppError');

const allergenSynonyms = new Map([
  ['peanuts', 'peanut'],
  ['groundnut', 'peanut'],
  ['groundnuts', 'peanut'],
  ['dairy', 'milk'],
  ['lactose', 'milk'],
  ['soya', 'soy'],
  ['soybean', 'soy'],
  ['soybeans', 'soy'],
  ['wheat', 'gluten'],
  ['shrimp', 'shellfish'],
  ['prawn', 'shellfish'],
  ['crab', 'shellfish'],
  ['lobster', 'shellfish'],
]);

function normalizeAllergen(allergen) {
  const normalized = allergen.trim().toLowerCase();
  return allergenSynonyms.get(normalized) || normalized;
}

function hasCompleteAllergenInformation(dish) {
  return Array.isArray(dish.allergens) &&
    dish.allergens.every((allergen) => typeof allergen === 'string' && allergen.trim().length > 0);
}

function getDishCompatibility(dish, profile) {
  const knownFoodClassification = ['veg', 'egg', 'nonveg'].includes(dish.vegType);
  const compatibleWithDiet = knownFoodClassification && (
    profile.diet === 'nonveg' ||
    (profile.diet === 'veg' && dish.vegType === 'veg') ||
    (profile.diet === 'eggetarian' && ['veg', 'egg'].includes(dish.vegType)) ||
    (profile.diet === 'jain' && dish.vegType === 'veg' && dish.jainFriendly === true)
  );
  const profileAllergens = new Set(
    (profile.allergens ?? []).map(normalizeAllergen),
  );
  const dishAllergens = Array.isArray(dish.allergens)
    ? dish.allergens.filter((allergen) => typeof allergen === 'string')
    : [];
  const allergenWarnings = dishAllergens.filter((allergen) =>
    profileAllergens.has(normalizeAllergen(allergen)),
  );

  return {
    compatibleWithDiet,
    allergenWarnings,
    allergenInfoComplete: hasCompleteAllergenInformation(dish),
  };
}

function assertDishCompatibleWithProfile(dish, profile) {
  const compatibility = getDishCompatibility(dish, profile);
  if (!compatibility.allergenInfoComplete) {
    throw new AppError('Dish allergen information is missing or incomplete', 422);
  }
  if (!compatibility.compatibleWithDiet) {
    throw new AppError('Dish does not match the authenticated user diet', 422);
  }
  if (compatibility.allergenWarnings.length > 0) {
    throw new AppError('Dish contains allergens in the authenticated user profile', 422);
  }
}

module.exports = {
  assertDishCompatibleWithProfile,
  getDishCompatibility,
  hasCompleteAllergenInformation,
  normalizeAllergen,
};
