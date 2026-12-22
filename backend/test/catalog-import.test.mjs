import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { parseCsv, readDataset, validateDataset } = require('../scripts/seed-catalog')

describe('catalog importer', () => {
  it.each(['json', 'csv'])('validates the complete %s dataset', (format) => {
    const catalog = validateDataset(readDataset(format))

    expect(catalog.errors).toEqual([])
    expect(catalog.restaurants).toHaveLength(120)
    expect(catalog.dishes).toHaveLength(3000)
    expect(catalog.dishes[0].restaurant_id).toBe(catalog.restaurants[0].id)
  })

  it('parses quoted CSV fields and escaped quotes', () => {
    const { rows } = parseCsv('name,description\r\nDish,"fresh, with ""spice"""\r\n', 'test.csv')

    expect(rows[0].record).toEqual({ name: 'Dish', description: 'fresh, with "spice"' })
  })

  it('reports duplicate IDs and dishes with missing restaurant references', () => {
    const { restaurants, dishes } = readDataset('json')
    const catalog = validateDataset({
      restaurants: [restaurants[0], restaurants[0]],
      dishes: [
        {
          ...dishes[0],
          record: { ...dishes[0].record, restaurant_id: 'R999' },
        },
      ],
    })

    expect(catalog.restaurants).toHaveLength(1)
    expect(catalog.dishes).toHaveLength(0)
    expect(catalog.errors.map(({ message }) => message)).toEqual([
      'duplicate source identifier',
      'references unknown restaurant R999',
    ])
  })
})
