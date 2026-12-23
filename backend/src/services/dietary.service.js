const AppError = require('../utils/AppError');

function getDishCompatibility(dish, profile) {
  const compatibleWithDiet =
    profile.diet === 'nonveg' ||
    (profile.diet === 'veg' && dish.vegType === 'veg') ||
    (profile.diet === 'eggetarian' && dish.vegType !== 'nonveg') ||
    (profile.diet === 'jain' && dish.vegType === 'veg' && dish.jainFriendly);
  const profileAllergens = new Set(
    (profile.allergens ?? []).map((allergen) => allergen.toLowerCase()),
  );
  const allergenWarnings = (dish.allergens ?? []).filter((allergen) =>
    profileAllergens.has(allergen.toLowerCase()),
  );

  return { compatibleWithDiet, allergenWarnings };
}

function assertDishCompatibleWithProfile(dish, profile) {
  const compatibility = getDishCompatibility(dish, profile);
  if (!compatibility.compatibleWithDiet) {
    throw new AppError('Dish does not match the authenticated user diet', 422);
  }
  if (compatibility.allergenWarnings.length > 0) {
    throw new AppError('Dish contains allergens in the authenticated user profile', 422);
  }
}

module.exports = { assertDishCompatibleWithProfile, getDishCompatibility };
