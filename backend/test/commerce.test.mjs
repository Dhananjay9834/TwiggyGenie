import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const testDatabase = `twiggy_genie_commerce_test_${randomUUID().replaceAll('-', '')}`
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/${testDatabase}`
process.env.JWT_SECRET = randomUUID().replaceAll('-', '').padEnd(32, 't')
process.env.JWT_EXPIRES_IN = '1h'

const require = createRequire(import.meta.url)
const mongoose = require('mongoose')
const app = require('../src/app')
const Cart = require('../src/models/Cart')
const Dish = require('../src/models/Dish')
const Restaurant = require('../src/models/Restaurant')
const User = require('../src/models/User')
const { createAccessToken } = require('../src/utils/accessToken')

let server
let baseUrl
let owner
let otherUser
let ownerToken
let otherUserToken

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

async function responseBody(response) {
  return response.json()
}

describe('restaurant and cart commerce APIs', () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI)
    await Promise.all([Cart.init(), Dish.init(), Restaurant.init(), User.init()])

    const [delhiRestaurant, closedRestaurant, puneRestaurant, nonVegRestaurant] =
      await Restaurant.create([
      {
        externalId: 'R100',
        name: 'Delhi Kitchen',
        city: 'Delhi',
        cuisine: 'Indian',
        description: 'Local test restaurant',
        lat: 28.6139,
        lng: 77.209,
        rating: 4.5,
        openHours: '10:00-22:00',
        isOpen: true,
        priceBand: 2,
      },
      {
        externalId: 'R101',
        name: 'Closed Kitchen',
        city: 'Delhi',
        cuisine: 'Indian',
        description: 'Closed test restaurant',
        lat: 28.65,
        lng: 77.209,
        rating: 4.2,
        openHours: '10:00-22:00',
        isOpen: false,
        priceBand: 1,
      },
      {
        externalId: 'R102',
        name: 'Pune Kitchen',
        city: 'Pune',
        cuisine: 'Chinese',
        description: 'Pune test restaurant',
        lat: 18.52,
        lng: 73.85,
        rating: 4.8,
        openHours: '11:00-23:00',
        isOpen: true,
        priceBand: 4,
      },
      {
        externalId: 'R103',
        name: 'Mumbai Kitchen',
        city: 'Mumbai',
        cuisine: 'Thai',
        description: 'Mumbai test restaurant',
        lat: 19.076,
        lng: 72.8777,
        rating: 4.1,
        openHours: '12:00-23:00',
        isOpen: true,
        priceBand: 1,
      },
    ])

    await Dish.create([
      {
        externalId: 'D1001',
        restaurant: delhiRestaurant._id,
        name: 'Vegetable Curry',
        vegType: 'veg',
        jainFriendly: true,
        spiceLevel: 2,
        allergens: [],
        price: 120,
        prepMinutes: 15,
        rating: 4.6,
      },
      {
        externalId: 'D1002',
        restaurant: delhiRestaurant._id,
        name: 'Chicken Curry',
        vegType: 'nonveg',
        jainFriendly: false,
        spiceLevel: 4,
        allergens: ['dairy'],
        price: 300,
        prepMinutes: 25,
        rating: 4.8,
      },
      {
        externalId: 'D1004',
        restaurant: closedRestaurant._id,
        name: 'Closed Restaurant Dish',
        vegType: 'veg',
        jainFriendly: false,
        spiceLevel: 2,
        allergens: [],
        price: 100,
        prepMinutes: 10,
        rating: 4,
      },
      {
        externalId: 'D1003',
        restaurant: puneRestaurant._id,
        name: 'Pune Noodles',
        vegType: 'veg',
        jainFriendly: false,
        spiceLevel: 1,
        allergens: ['soy'],
        price: 80,
        prepMinutes: 10,
        rating: 4.9,
      },
      {
        externalId: 'D1005',
        restaurant: nonVegRestaurant._id,
        name: 'Mumbai Chicken',
        vegType: 'nonveg',
        jainFriendly: false,
        spiceLevel: 1,
        allergens: [],
        price: 90,
        prepMinutes: 10,
        rating: 4.2,
      },
      {
        externalId: 'D1006',
        restaurant: delhiRestaurant._id,
        name: 'Non Jain Vegetables',
        vegType: 'veg',
        jainFriendly: false,
        spiceLevel: 1,
        allergens: [],
        price: 150,
        prepMinutes: 10,
        rating: 4,
      },
      {
        externalId: 'D1007',
        restaurant: delhiRestaurant._id,
        name: 'Egg Curry',
        vegType: 'egg',
        jainFriendly: false,
        spiceLevel: 1,
        allergens: [],
        price: 150,
        prepMinutes: 10,
        rating: 4,
      },
      {
        externalId: 'D1008',
        restaurant: delhiRestaurant._id,
        name: 'Groundnut Curry',
        vegType: 'veg',
        jainFriendly: false,
        spiceLevel: 1,
        allergens: ['groundnuts'],
        price: 150,
        prepMinutes: 10,
        rating: 4,
      },
    ])

    ;[owner, otherUser] = await User.create([
      {
        name: 'Cart Owner',
        email: 'cart-owner@example.test',
        passwordHash: 'test-hash',
        city: 'Delhi',
        diet: 'veg',
      },
      {
        name: 'Other User',
        email: 'other-cart-user@example.test',
        passwordHash: 'test-hash',
        city: 'Pune',
        diet: 'veg',
      },
    ])
    ownerToken = createAccessToken(owner._id)
    otherUserToken = createAccessToken(otherUser._id)

    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  beforeEach(async () => {
    await Promise.all([
      Cart.deleteMany({}),
      User.updateOne({ _id: owner._id }, { $set: { diet: 'veg', allergens: [], defaultBudget: 0 } }),
      User.updateOne({ _id: otherUser._id }, { $set: { diet: 'veg', allergens: [], defaultBudget: 0 } }),
    ])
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

  it('filters restaurants and returns distance-based ETA estimates', async () => {
    const query = new URLSearchParams({
      city: 'Delhi',
      cuisine: 'Indian',
      vegetarian: 'true',
      budget: '200',
      minRating: '4.1',
      maxDeliveryEta: '15',
      spiceLevel: '2',
      deliveryLat: '28.6139',
      deliveryLng: '77.209',
    })
    const response = await request(`/api/restaurants?${query}`)
    const body = await responseBody(response)

    expect(response.status).toBe(200)
    expect(body.data).toHaveLength(1)
    expect(body.data[0]).toMatchObject({
      id: 'R100',
      matchingDishCount: 1,
      deliveryEta: {
        preparationMinutes: 15,
        travelMinutes: 0,
        estimatedMinutes: 15,
        guaranteed: false,
      },
    })
  })

  it('applies city, cuisine, vegetarian, budget, rating, and spice filters', async () => {
    const cityResponse = await request('/api/restaurants?city=Pune')
    expect((await responseBody(cityResponse)).data.map((item) => item.id)).toEqual([
      'R102',
    ])

    const cuisineResponse = await request('/api/restaurants?cuisine=Chinese')
    expect((await responseBody(cuisineResponse)).data.map((item) => item.id)).toEqual([
      'R102',
    ])

    const vegetarianResponse = await request('/api/restaurants?vegetarian=true')
    expect((await responseBody(vegetarianResponse)).data.map((item) => item.id)).not.toContain(
      'R103',
    )

    const unrestrictedDietResponse = await request('/api/restaurants?vegetarian=false')
    expect((await responseBody(unrestrictedDietResponse)).data.map((item) => item.id)).toContain(
      'R103',
    )

    const budgetResponse = await request('/api/restaurants?budget=100')
    expect((await responseBody(budgetResponse)).data.map((item) => item.id)).not.toContain(
      'R100',
    )
    expect(
      (await responseBody(await request('/api/restaurants?budget=0'))).data,
    ).toEqual([])

    const ratingResponse = await request('/api/restaurants?minRating=4.6')
    expect((await responseBody(ratingResponse)).data.map((item) => item.id)).toEqual([
      'R102',
    ])

    const spiceResponse = await request('/api/restaurants/R100/menu?spiceLevel=4')
    expect((await responseBody(spiceResponse)).data.map((item) => item.id)).toEqual([
      'D1002',
    ])
  })

  it('serves restaurant details and filtered restaurant menus by source ID', async () => {
    const detailResponse = await request('/api/restaurants/R100')
    const detailBody = await responseBody(detailResponse)
    expect(detailResponse.status).toBe(200)
    expect(detailBody.data).toMatchObject({
      id: 'R100',
      city: 'Delhi',
      location: { lat: 28.6139, lng: 77.209 },
      openingHours: '10:00-22:00',
    })

    const query = new URLSearchParams({
      vegetarian: 'true',
      budget: '200',
      spiceLevel: '2',
      deliveryLat: '28.6139',
      deliveryLng: '77.209',
    })
    const menuResponse = await request(`/api/restaurants/R100/menu?${query}`)
    const menuBody = await responseBody(menuResponse)
    expect(menuResponse.status).toBe(200)
    expect(menuBody.data).toHaveLength(1)
    expect(menuBody.data[0]).toMatchObject({
      id: 'D1001',
      price: 120,
      deliveryEta: { estimatedMinutes: 15, guaranteed: false },
    })
    expect(menuBody.meta.restaurant.id).toBe('R100')

    expect((await request('/api/restaurants/R999')).status).toBe(404)
  })

  it('requires destination coordinates for ETA filters and validates search values', async () => {
    expect((await request('/api/restaurants?maxDeliveryEta=30')).status).toBe(400)
    expect((await request('/api/restaurants?deliveryLat=28.6')).status).toBe(400)
    expect((await request('/api/restaurants?spiceLevel=8')).status).toBe(400)
  })

  it('requires authentication and scopes carts to the authenticated user', async () => {
    expect((await request('/api/cart')).status).toBe(401)
    expect(
      (
        await request('/api/cart/items', {
          method: 'POST',
          body: { dishId: 'D1001', quantity: 1 },
        })
      ).status,
    ).toBe(401)

    const emptyResponse = await request('/api/cart', { token: ownerToken })
    expect((await responseBody(emptyResponse)).data).toMatchObject({
      items: [],
      subtotal: 0,
      total: 0,
    })

    const addResponse = await request('/api/cart/items', {
      method: 'POST',
      token: ownerToken,
      body: { dishId: 'D1001', quantity: 2, price: 1 },
    })
    expect(addResponse.status).toBe(400)

    const actualAddResponse = await request('/api/cart/items', {
      method: 'POST',
      token: ownerToken,
      body: { dishId: 'D1001', quantity: 2 },
    })
    const actualAddBody = await responseBody(actualAddResponse)
    expect(actualAddResponse.status).toBe(201)
    expect(actualAddBody.data).toMatchObject({
      subtotal: 240,
      total: 240,
      items: [{ quantity: 2, unitPrice: 120, lineTotal: 240 }],
    })

    const foreignCart = await request('/api/cart', { token: otherUserToken })
    expect((await responseBody(foreignCart)).data.items).toEqual([])
    const itemId = actualAddBody.data.items[0].itemId
    expect(
      (
        await request('/api/cart/items/not-an-item-id', {
          method: 'PUT',
          token: ownerToken,
          body: { quantity: 1 },
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await request(`/api/cart/items/${itemId}`, {
          method: 'PUT',
          token: otherUserToken,
          body: { quantity: 4 },
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await request(`/api/cart/items/${itemId}`, {
          method: 'DELETE',
          token: otherUserToken,
        })
      ).status,
    ).toBe(404)
  })

  it('adds, updates, prices, and removes only available dishes from one restaurant', async () => {
    await User.updateOne({ _id: owner._id }, { $set: { diet: 'nonveg' } })
    const firstAdd = await request('/api/cart/items', {
      method: 'POST',
      token: ownerToken,
      body: { dishId: 'D1001', quantity: 2 },
    })
    const firstCart = await responseBody(firstAdd)
    const firstItemId = firstCart.data.items[0].itemId
    expect(firstAdd.status).toBe(201)

    const repeatedAdd = await request('/api/cart/items', {
      method: 'POST',
      token: ownerToken,
      body: { dishId: 'D1001', quantity: 1 },
    })
    expect(repeatedAdd.status).toBe(200)
    expect((await responseBody(repeatedAdd)).data.items[0].quantity).toBe(3)

    const secondAdd = await request('/api/cart/items', {
      method: 'POST',
      token: ownerToken,
      body: { dishId: 'D1002', quantity: 1 },
    })
    const secondCart = await responseBody(secondAdd)
    expect(secondAdd.status).toBe(201)
    expect(secondCart.data.subtotal).toBe(660)

    const secondItemId = secondCart.data.items.find(
      (item) => item.dish.id === 'D1002',
    ).itemId
    const updateResponse = await request(`/api/cart/items/${firstItemId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { quantity: 2 },
    })
    const updatedCart = await responseBody(updateResponse)
    expect(updateResponse.status).toBe(200)
    expect(updatedCart.data.subtotal).toBe(540)

    for (const quantity of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
      expect(
        (
          await request('/api/cart/items', {
            method: 'POST',
            token: ownerToken,
            body: { dishId: 'D1001', quantity },
          })
        ).status,
      ).toBe(400)
    }
    expect(
      (
        await request(`/api/cart/items/${firstItemId}`, {
          method: 'PUT',
          token: ownerToken,
          body: { quantity: 0 },
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await request('/api/cart/items', {
          method: 'POST',
          token: ownerToken,
          body: { dishId: 'D9999', quantity: 1 },
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await request('/api/cart/items', {
          method: 'POST',
          token: ownerToken,
          body: { dishId: 'D1004', quantity: 1 },
        })
      ).status,
    ).toBe(409)
    expect(
      (
        await request('/api/cart/items', {
          method: 'POST',
          token: ownerToken,
          body: { dishId: 'D1003', quantity: 1 },
        })
      ).status,
    ).toBe(409)

    const removeResponse = await request(`/api/cart/items/${secondItemId}`, {
      method: 'DELETE',
      token: ownerToken,
    })
    expect((await responseBody(removeResponse)).data.subtotal).toBe(240)

    const removeFinalResponse = await request(`/api/cart/items/${firstItemId}`, {
      method: 'DELETE',
      token: ownerToken,
    })
    expect((await responseBody(removeFinalResponse)).data).toMatchObject({
      items: [],
      subtotal: 0,
      total: 0,
    })
  })

    it('enforces diet, allergen synonyms, and saved budget on cart add and quantity update', async () => {
      await User.updateOne(
        { _id: owner._id },
        { $set: { diet: 'veg', allergens: ['peanuts'], defaultBudget: 250 } },
      )
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1002', quantity: 1 },
      })).status).toBe(422)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1008', quantity: 1 },
      })).status).toBe(422)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1001', quantity: 2 },
      })).status).toBe(422)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1001', quantity: 1, budgetLimit: 300 },
      })).status).toBe(422)

      const added = await responseBody(await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1001', quantity: 1, budgetLimit: 200 },
      }))
      expect(added.data.budgetLimit).toBe(200)
      const itemId = added.data.items[0].itemId
      expect((await request(`/api/cart/items/${itemId}`, {
        method: 'PUT',
        token: ownerToken,
        body: { quantity: 2 },
      })).status).toBe(422)
    })

    it('enforces Jain and eggetarian classifications while allowing nonveg profiles both classes', async () => {
      await User.updateOne({ _id: owner._id }, { $set: { diet: 'jain' } })
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1006', quantity: 1 },
      })).status).toBe(422)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1001', quantity: 1 },
      })).status).toBe(201)

      await Cart.deleteMany({})
      await User.updateOne({ _id: owner._id }, { $set: { diet: 'eggetarian' } })
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1007', quantity: 1 },
      })).status).toBe(201)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: ownerToken,
        body: { dishId: 'D1002', quantity: 1 },
      })).status).toBe(422)

      await Cart.deleteMany({})
      await User.updateOne({ _id: otherUser._id }, { $set: { diet: 'nonveg' } })
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: otherUserToken,
        body: { dishId: 'D1001', quantity: 1 },
      })).status).toBe(201)
      expect((await request('/api/cart/items', {
        method: 'POST',
        token: otherUserToken,
        body: { dishId: 'D1002', quantity: 1 },
      })).status).toBe(201)
    })

    it('rejects catalogue records with missing allergen metadata', async () => {
      const externalId = 'D-UNKNOWN-ALLERGENS'
      await Dish.collection.insertOne({
        externalId,
        restaurant: await Restaurant.findOne({ externalId: 'R100' }).then((record) => record._id),
        name: 'Unverified Recipe',
        vegType: 'veg',
        jainFriendly: false,
        spiceLevel: 1,
        price: 100,
        prepMinutes: 10,
        rating: 4,
      })
      try {
        const response = await request('/api/cart/items', {
          method: 'POST',
          token: ownerToken,
          body: { dishId: externalId, quantity: 1 },
        })
        expect(response.status).toBe(422)
        expect((await responseBody(response)).error.message).toContain('allergen information')
      } finally {
        await Dish.deleteOne({ externalId })
      }
    })
})
