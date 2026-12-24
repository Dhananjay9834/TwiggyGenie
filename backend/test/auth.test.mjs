import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const testDatabase = `twiggy_genie_auth_test_${randomUUID().replaceAll('-', '')}`
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/${testDatabase}`
process.env.JWT_SECRET = randomUUID().replaceAll('-', '').padEnd(32, 't')
process.env.JWT_EXPIRES_IN = '1h'
process.env.BCRYPT_ROUNDS = '10'
process.env.ENABLE_EVAL_TOKEN = 'false'

const require = createRequire(import.meta.url)
const mongoose = require('mongoose')
const app = require('../src/app')
const User = require('../src/models/User')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')

const apiPrefix = '/api'
let baseUrl

function uniqueEmail() {
  return `user-${randomUUID()}@example.test`
}

async function signup(overrides = {}) {
  const input = {
    name: 'Twiggy Test User',
    email: uniqueEmail(),
    password: 'correct-horse-battery-staple',
    city: 'Bengaluru',
    diet: 'veg',
    allergens: [],
    defaultBudget: 450,
    ...overrides,
  }
  const response = await fetch(`${baseUrl}${apiPrefix}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const body = await response.json()
  const token = tokenFromCookie(response.headers.get('set-cookie'))
  return { input, response, body, token }
}

function tokenFromCookie(setCookie) {
  const firstPart = setCookie?.split(';', 1)[0] || ''
  return firstPart.startsWith('twiggy_access=')
    ? decodeURIComponent(firstPart.slice('twiggy_access='.length))
    : null
}

async function fetchMe(token, query = '') {
  return fetch(`${baseUrl}${apiPrefix}/auth/me${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

describe('authentication and profiles', () => {
  let server

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI)
    await User.init()
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  afterAll(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }

    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    }
  })

  it('signs up with a bcrypt hash, sets an HttpOnly JWT cookie, and rejects duplicate email', async () => {
    const { input, response, body, token } = await signup({ email: uniqueEmail() })

    expect(response.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.data.user).toMatchObject({
      name: input.name,
      email: input.email,
      city: input.city,
      diet: input.diet,
    })
    expect(body.data.user.passwordHash).toBeUndefined()
    expect(body.data.token).toBeUndefined()
    expect(token).toEqual(expect.any(String))
    expect(response.headers.get('set-cookie')).toMatch(/;\s*HttpOnly/i)
    expect(response.headers.get('set-cookie')).toMatch(/;\s*SameSite=Lax/i)
    const tokenPayload = jwt.verify(token, process.env.JWT_SECRET)
    expect(tokenPayload.sub).toBe(body.data.user.id)
    expect(tokenPayload.userId).toBe(body.data.user.id)

    const storedUser = await User.findById(body.data.user.id).select('+passwordHash')
    expect(storedUser.passwordHash).not.toBe(input.password)
    expect(await bcrypt.compare(input.password, storedUser.passwordHash)).toBe(true)

    const duplicate = await signup({ email: input.email })
    expect(duplicate.response.status).toBe(409)
    expect(duplicate.body.error.message).toMatch(/already exists/)
  })

  it('logs in with a case-insensitive email and returns a generic invalid-credentials error', async () => {
    const { input } = await signup()
    const login = async (email, password) =>
      fetch(`${baseUrl}${apiPrefix}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

    const response = await login(input.email.toUpperCase(), input.password)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.data.user.email).toBe(input.email.toLowerCase())
    expect(body.data.token).toBeUndefined()
    expect(tokenFromCookie(response.headers.get('set-cookie'))).toEqual(expect.any(String))

    const invalidResponse = await login(input.email, 'wrong-password-123')
    expect(invalidResponse.status).toBe(401)
    expect((await invalidResponse.json()).error.message).toBe('Invalid email or password')
  })

  it('authenticates with the HttpOnly cookie and clears it on logout', async () => {
    const { response: signupResponse } = await signup()
    const cookie = signupResponse.headers.get('set-cookie').split(';', 1)[0]
    const profileResponse = await fetch(`${baseUrl}${apiPrefix}/auth/me`, {
      headers: { Cookie: cookie },
    })
    expect(profileResponse.status).toBe(200)

    const logoutResponse = await fetch(`${baseUrl}${apiPrefix}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    })
    expect(logoutResponse.status).toBe(200)
    expect(logoutResponse.headers.get('set-cookie')).toMatch(/Expires=Thu, 01 Jan 1970/i)
  })

  it('requires a bearer token and only reads or updates the authenticated profile', async () => {
    const first = await signup({ name: 'First User' })
    const second = await signup({ name: 'Second User', city: 'Delhi' })

    expect((await fetchMe('')).status).toBe(401)
    expect((await fetchMe('not-a-valid-token')).status).toBe(401)
    expect(
      (
        await fetch(`${baseUrl}${apiPrefix}/auth/profile`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ city: 'Pune' }),
        })
      ).status,
    ).toBe(401)

    const ownProfileResponse = await fetchMe(
      first.token,
      `?userId=${second.body.data.user.id}`,
    )
    expect(ownProfileResponse.status).toBe(200)
    expect((await ownProfileResponse.json()).data.user.name).toBe('First User')

    const attemptedImpersonation = await fetch(`${baseUrl}${apiPrefix}/auth/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${first.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ city: 'Pune', userId: second.body.data.user.id }),
    })
    expect(attemptedImpersonation.status).toBe(400)

    const updatedResponse = await fetch(`${baseUrl}${apiPrefix}/auth/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${first.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        city: 'Pune',
        allergens: [' Peanuts '],
        defaultBudget: 800,
      }),
    })
    const updatedBody = await updatedResponse.json()

    expect(updatedResponse.status).toBe(200)
    expect(updatedBody.data.user).toMatchObject({
      id: first.body.data.user.id,
      city: 'Pune',
      allergens: ['peanuts'],
      defaultBudget: 800,
    })
    expect(updatedBody.data.user.passwordHash).toBeUndefined()
    expect((await (await fetchMe(second.token)).json()).data.user.city).toBe('Delhi')
  })

  it('returns a fresh, profile-bound bearer token for every valid evaluation request', async () => {
    const profile = {
      diet: 'veg',
      allergens: ['peanuts'],
      city: 'Pune',
      budget: 500,
    }
    const createToken = () =>
      fetch(`${baseUrl}${apiPrefix}/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      })

    const firstResponse = await createToken()
    const firstBody = await firstResponse.json()
    const secondResponse = await createToken()
    const secondBody = await secondResponse.json()

    expect(firstResponse.status).toBe(201)
    expect(secondResponse.status).toBe(201)
    expect(Object.keys(firstBody)).toEqual(['token'])
    expect(Object.keys(secondBody)).toEqual(['token'])
    expect(firstBody.token).not.toBe(secondBody.token)

    const firstPayload = jwt.verify(firstBody.token, process.env.JWT_SECRET)
    const secondPayload = jwt.verify(secondBody.token, process.env.JWT_SECRET)
    expect(firstPayload.sub).not.toBe(secondPayload.sub)

    const firstUserResponse = await fetchMe(firstBody.token)
    const secondUserResponse = await fetchMe(secondBody.token)
    expect(firstUserResponse.status).toBe(200)
    expect(secondUserResponse.status).toBe(200)

    const firstUser = (await firstUserResponse.json()).data.user
    const secondUser = (await secondUserResponse.json()).data.user
    expect(firstUser.id).not.toBe(secondUser.id)
    expect(firstUser).toMatchObject({
      city: 'Pune',
      diet: 'veg',
      allergens: ['peanuts'],
      defaultBudget: 500,
    })
    expect(secondUser).toMatchObject({
      city: 'Pune',
      diet: 'veg',
      allergens: ['peanuts'],
      defaultBudget: 500,
    })
    expect(firstUser.passwordHash).toBeUndefined()
    expect(secondUser.passwordHash).toBeUndefined()
  })

  it('rejects invalid signup, profile, and evaluation input', async () => {
    const invalidSignup = await signup({ diet: 'carnivore' })
    expect(invalidSignup.response.status).toBe(400)

    const evaluationResponse = await fetch(`${baseUrl}${apiPrefix}/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        diet: 'carnivore',
        allergens: ['peanuts'],
        city: 'Pune',
        budget: 500,
      }),
    })
    expect(evaluationResponse.status).toBe(400)
  })
})
