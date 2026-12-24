import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { sanitizeToolTraceValue } = require('../src/agent/toolTrace.js')

describe('tool trace payload safety', () => {
  it('keeps real tool data while redacting confirmation and delivery secrets', () => {
    const result = sanitizeToolTraceValue({
      restaurant: { name: 'Garden Kitchen' },
      items: [{ name: 'Spicy Paneer', quantity: 2 }],
      confirmationId: 'server-only-confirmation',
      deliveryAddress: 'private address',
    })

    expect(result).toMatchObject({
      restaurant: { name: 'Garden Kitchen' },
      items: [{ name: 'Spicy Paneer', quantity: 2 }],
      confirmationId: '[redacted]',
      deliveryAddress: '[redacted]',
    })
    expect(JSON.stringify(result)).not.toContain('server-only-confirmation')
    expect(JSON.stringify(result)).not.toContain('private address')
  })

  it('bounds large tool outputs while marking omitted data', () => {
    const result = sanitizeToolTraceValue({
      matches: Array.from({ length: 22 }, (_, index) => ({ id: index })),
    })

    expect(result.matches).toHaveLength(21)
    expect(result.matches.at(-1)).toEqual({ _truncatedItems: 2 })
  })
})
