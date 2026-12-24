import { describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const errorHandler = require('../src/middleware/errorHandler.js')

function createResponse() {
  return {
    locals: {},
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

describe('agent error responses', () => {
  it('exposes only explicitly approved service configuration errors and includes tool traces', () => {
    const response = createResponse()
    const error = new Error('Gemini is not configured; set GEMINI_API_KEY')
    error.statusCode = 503
    error.publicMessage = true
    response.locals.toolTrace = [{
      name: 'get_menu',
      status: 'failure',
      result: { error: 'restaurant is closed' },
    }]

    errorHandler(error, {}, response, vi.fn())

    expect(response.statusCode).toBe(503)
    expect(response.body.error.message).toBe(error.message)
    expect(response.body.toolTrace).toEqual(response.locals.toolTrace)
  })

  it('keeps unexpected server errors generic', () => {
    const response = createResponse()

    errorHandler(new Error('internal detail'), {}, response, vi.fn())

    expect(response.statusCode).toBe(500)
    expect(response.body.error.message).toBe('An unexpected server error occurred')
  })
})
