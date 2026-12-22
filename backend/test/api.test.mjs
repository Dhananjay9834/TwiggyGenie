import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_api_routes_test'
process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-characters'

const require = createRequire(import.meta.url)
const app = require('../src/app')

describe('API routes', () => {
  let server
  let baseUrl

  beforeAll(async () => {
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  afterAll(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  })

  it('returns health and database connection state', async () => {
    const response = await fetch(`${baseUrl}/api/health`)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data.status).toBe('ok')
    expect(body.data.database).toBe('disconnected')
  })

  it('returns actual supplied catalog items for a city', async () => {
    const response = await fetch(`${baseUrl}/api/menu?city=Bengaluru&limit=2`)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data).toHaveLength(2)
    expect(body.data[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      restaurant: { city: 'Bengaluru' },
    })
    expect(body.meta.total).toBeGreaterThan(2)
  })

  it('rejects invalid menu query parameters', async () => {
    const response = await fetch(`${baseUrl}/api/menu?limit=25`)
    const body = await response.json()

    expect(response.status).toBe(400)
    expect(body.success).toBe(false)
    expect(body.error.message).toBe('Request validation failed')
  })

  it('returns a consistent error response for unknown routes', async () => {
    const response = await fetch(`${baseUrl}/api/missing`)
    const body = await response.json()

    expect(response.status).toBe(404)
    expect(body.success).toBe(false)
  })
})
