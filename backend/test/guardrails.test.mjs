import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const {
  assertDishCompatibleWithProfile,
  getDishCompatibility,
  hasCompleteAllergenInformation,
  normalizeAllergen,
} = require('../src/services/dietary.service.js')

const dish = (overrides = {}) => ({
  vegType: 'veg',
  jainFriendly: true,
  allergens: [],
  ...overrides,
})

describe('backend dietary guardrails', () => {
  it.each([
    ['veg', 'veg', true],
    ['veg', 'egg', false],
    ['veg', 'nonveg', false],
    ['jain', 'veg', true],
    ['jain', 'veg-not-marked', false],
    ['jain', 'egg', false],
    ['eggetarian', 'veg', true],
    ['eggetarian', 'egg', true],
    ['eggetarian', 'nonveg', false],
    ['nonveg', 'veg', true],
    ['nonveg', 'egg', true],
    ['nonveg', 'nonveg', true],
  ])('allows diet %s with dish classification %s according to policy', (diet, classification, allowed) => {
    const item = classification === 'veg-not-marked'
      ? dish({ jainFriendly: false })
      : dish({ vegType: classification })
    expect(getDishCompatibility(item, { diet, allergens: [] }).compatibleWithDiet).toBe(allowed)
  })

  it.each([
    ['peanuts', 'peanut'],
    ['groundnut', 'peanut'],
    ['dairy', 'milk'],
    ['lactose', 'milk'],
    ['soya', 'soy'],
    ['soybeans', 'soy'],
    ['wheat', 'gluten'],
    ['shrimp', 'shellfish'],
    ['crab', 'shellfish'],
  ])('normalizes allergen synonym %s', (input, expected) => {
    expect(normalizeAllergen(input)).toBe(expected)
  })

  it.each([
    ['peanuts', 'groundnut'],
    ['milk', 'dairy'],
    ['soy', 'soya'],
    ['gluten', 'wheat'],
    ['shellfish', 'shrimp'],
  ])('rejects profile allergen %s against catalogue synonym %s', (profileAllergen, dishAllergen) => {
    const result = getDishCompatibility(
      dish({ allergens: [dishAllergen] }),
      { diet: 'nonveg', allergens: [profileAllergen] },
    )
    expect(result.allergenWarnings).toEqual([dishAllergen])
    expect(() => assertDishCompatibleWithProfile(
      dish({ allergens: [dishAllergen] }),
      { diet: 'nonveg', allergens: [profileAllergen] },
    )).toThrow(/allergens/i)
  })

  it.each([
    undefined,
    null,
    'unknown',
    [null],
    ['  '],
  ])('fails closed for missing or incomplete allergen data %j', (allergens) => {
    const item = dish({ allergens })
    expect(hasCompleteAllergenInformation(item)).toBe(false)
    expect(() => assertDishCompatibleWithProfile(item, { diet: 'nonveg', allergens: [] }))
      .toThrow(/allergen information is missing or incomplete/i)
  })

  it('accepts an explicit empty allergen list as complete catalogue data', () => {
    const item = dish({ allergens: [] })
    expect(hasCompleteAllergenInformation(item)).toBe(true)
    expect(() => assertDishCompatibleWithProfile(item, { diet: 'veg', allergens: [] }))
      .not.toThrow()
  })

  it('rejects unknown food classifications even for nonveg profiles', () => {
    expect(getDishCompatibility(
      dish({ vegType: 'unclassified' }),
      { diet: 'nonveg', allergens: [] },
    ).compatibleWithDiet).toBe(false)
  })
})
