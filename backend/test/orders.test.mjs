import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const databaseName = `twiggy_genie_orders_test_${randomUUID().replaceAll('-', '')}`
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/${databaseName}`
process.env.JWT_SECRET = randomUUID().replaceAll('-', '').padEnd(32, 'o')
process.env.JWT_EXPIRES_IN = '1h'
process.env.ORDER_STATUS_DELAY_MS = '1000'

const require = createRequire(import.meta.url)
const mongoose = require('mongoose')
const app = require('../src/app.js')
const Cart = require('../src/models/Cart.js')
const Dish = require('../src/models/Dish.js')
const Order = require('../src/models/Order.js')
const Restaurant = require('../src/models/Restaurant.js')
const User = require('../src/models/User.js')
const orderService = require('../src/services/order.service.js')
const orderStatusSimulator = require('../src/services/orderStatusSimulator.service.js')
const { createAccessToken } = require('../src/utils/accessToken.js')

let server
let baseUrl
let restaurant
let dish
let owner
let otherUser
let ownerToken
let otherUserToken

async function request(path, { method = 'GET', token = ownerToken, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`${baseUrl}/api${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

async function responseBody(response) {
  return response.json()
}

async function createCart(userId, quantity = 2) {
  return Cart.create({
    user: userId,
    restaurant: restaurant._id,
    items: [{ dish: dish._id, quantity }],
  })
}

async function createConfirmedOrder(deliveryAddress = '12 Garden Road, Delhi') {
  const previewResponse = await request('/orders/preview', {
    method: 'POST',
    body: {},
  })
  const previewBody = await responseBody(previewResponse)
  if (!previewResponse.ok) return { response: previewResponse, body: previewBody }

  const firstResponse = await request('/orders', {
    method: 'POST',
    body: {
      confirmationId: previewBody.data.confirmationId,
      deliveryAddress,
    },
  })
  const firstBody = await responseBody(firstResponse)
  if (!firstBody.data?.confirmationRequired) {
    return { response: firstResponse, body: firstBody, preview: previewBody.data }
  }

  const secondResponse = await request('/orders', {
    method: 'POST',
    body: {
      confirmationId: previewBody.data.confirmationId,
      confirmationStage: 'second',
      deliveryAddress,
    },
  })
  return {
    response: secondResponse,
    body: await responseBody(secondResponse),
    firstResponse,
    firstBody,
    preview: previewBody.data,
  }
}

async function waitForStatus(orderId, status, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const order = await Order.findById(orderId).lean()
    if (order?.status === status) return order
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  throw new Error(`Order ${orderId} did not reach ${status} within ${timeoutMs}ms`)
}

describe('authenticated order management API and status simulator', () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI)
    await Promise.all([Cart.init(), Dish.init(), Order.init(), Restaurant.init(), User.init()])

    restaurant = await Restaurant.create({
      externalId: 'ORDER-R1',
      name: 'Order Test Kitchen',
      city: 'Delhi',
      cuisine: 'Indian',
      description: 'Order test fixture',
      lat: 28.6139,
      lng: 77.209,
      rating: 4.5,
      openHours: '10:00-22:00',
      isOpen: true,
      priceBand: 2,
    })
    dish = await Dish.create({
      externalId: 'ORDER-D1',
      restaurant: restaurant._id,
      name: 'Paneer Curry',
      vegType: 'veg',
      jainFriendly: false,
      spiceLevel: 2,
      allergens: [],
      price: 120,
      prepMinutes: 15,
      rating: 4.5,
    })
    ;[owner, otherUser] = await User.create([
      {
        name: 'Order Owner',
        email: 'order-owner@example.test',
        passwordHash: 'test-hash',
        address: '12 Garden Road, Delhi',
        city: 'Delhi',
        diet: 'veg',
      },
      {
        name: 'Other User',
        email: 'order-other@example.test',
        passwordHash: 'test-hash',
        address: '9 Other Road, Delhi',
        city: 'Delhi',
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
    orderStatusSimulator.stopAllOrderProgress()
    await Promise.all([Order.deleteMany({}), Cart.deleteMany({})])
    await Promise.all([
      Restaurant.updateOne({ _id: restaurant._id }, { $set: { isOpen: true } }),
      Dish.updateOne({ _id: dish._id }, { $set: { price: 120 } }),
    ])
  })

  afterAll(async () => {
    orderStatusSimulator.stopAllOrderProgress()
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

  it('creates server-priced snapshots and returns only the authenticated user’s orders', async () => {
    await createCart(owner._id)
    const noPreviewResponse = await request('/orders', {
      method: 'POST',
      body: { deliveryAddress: '  44 New Street, Delhi  ' },
    })
    expect(noPreviewResponse.status).toBe(400)
    expect(await Order.countDocuments({ user: owner._id, status: 'PLACED' })).toBe(0)

    const { response: createdResponse, body: createdBody, preview } =
      await createConfirmedOrder('  44 New Street, Delhi  ')
    expect(createdResponse.status).toBe(201)
    expect(preview.total).toBe(280)
    expect(createdBody.data).toMatchObject({
      status: 'PLACED',
      deliveryAddress: '44 New Street, Delhi',
      subtotal: 240,
      deliveryFee: 40,
      total: 280,
      items: [
        {
          name: 'Paneer Curry',
          quantity: 2,
          unitPrice: 120,
          lineTotal: 240,
        },
      ],
    })
    await expect(
      orderService.updateOrderStatus(createdBody.data.orderId, 'PREPARING'),
    ).rejects.toMatchObject({ statusCode: 409 })

    await Dish.updateOne({ _id: dish._id }, { $set: { price: 999 } })
    const detailResponse = await request(`/orders/${createdBody.data.orderId}`)
    expect(detailResponse.status).toBe(200)
    const detailBody = await responseBody(detailResponse)
    expect(detailBody.data).toMatchObject({
      total: 280,
      items: [{ name: 'Paneer Curry', unitPrice: 120, lineTotal: 240 }],
    })

    const listResponse = await request('/orders')
    const listBody = await responseBody(listResponse)
    expect(listBody.data).toHaveLength(1)
    const foreignListResponse = await request('/orders', { token: otherUserToken })
    const foreignListBody = await responseBody(foreignListResponse)
    expect(foreignListBody.data).toEqual([])
    const foreignDetailResponse = await request(`/orders/${createdBody.data.orderId}`, {
      token: otherUserToken,
    })
    expect(foreignDetailResponse.status).toBe(404)
    const unauthenticatedResponse = await request('/orders', { token: null })
    expect(unauthenticatedResponse.status).toBe(401)
  })

  it('rejects invalid addresses, empty carts, closed restaurants, and malformed IDs', async () => {
    const invalidAddress = await request('/orders', {
      method: 'POST',
      body: { confirmationId: 'x'.repeat(48), deliveryAddress: '   ' },
    })
    expect(invalidAddress.status).toBe(400)

    const emptyCart = await request('/orders/preview', {
      method: 'POST',
      body: {},
    })
    expect(emptyCart.status).toBe(400)

    await createCart(owner._id)
    const previewResponse = await request('/orders/preview', {
      method: 'POST',
      body: {},
    })
    const previewBody = await responseBody(previewResponse)
    expect(previewResponse.status).toBe(200)
    await Restaurant.updateOne({ _id: restaurant._id }, { $set: { isOpen: false } })
    const closedRestaurantOrder = await request('/orders', {
      method: 'POST',
      body: {
        confirmationId: previewBody.data.confirmationId,
        deliveryAddress: '12 Garden Road, Delhi',
      },
    })
    expect(closedRestaurantOrder.status).toBe(409)
    const malformedIdResponse = await request('/orders/not-an-object-id')
    expect(malformedIdResponse.status).toBe(400)
  })

  it('requires two REST confirmations for high-value orders', async () => {
    await Dish.updateOne({ _id: dish._id }, { $set: { price: 2100 } })
    await createCart(owner._id, 1)
    const previewResponse = await request('/orders/preview', {
      method: 'POST',
      body: {},
    })
    const preview = await responseBody(previewResponse)
    expect(previewResponse.status).toBe(200)
    expect(preview.data.total).toBe(2140)

    const firstConfirmation = await request('/orders', {
      method: 'POST',
      body: {
        confirmationId: preview.data.confirmationId,
        deliveryAddress: '12 Garden Road, Delhi',
      },
    })
    expect(firstConfirmation.status).toBe(202)
    expect((await responseBody(firstConfirmation)).data).toMatchObject({
      confirmationRequired: true,
      total: 2140,
    })
    expect(await Order.countDocuments({ user: owner._id, status: 'PLACED' })).toBe(0)

    const secondConfirmation = await request('/orders', {
      method: 'POST',
      body: {
        confirmationId: preview.data.confirmationId,
        confirmationStage: 'second',
        deliveryAddress: '12 Garden Road, Delhi',
      },
    })
    expect(secondConfirmation.status).toBe(201)
    expect(await Order.countDocuments({ user: owner._id, status: 'PLACED' })).toBe(1)
  })

  it('simulates every valid stage independently and never advances a cancelled order', async () => {
    await createCart(owner._id, 1)
    const { body: cancelledBody } = await createConfirmedOrder()
    const cancelledOrder = cancelledBody.data

    const cancelResponse = await request(`/orders/${cancelledOrder.orderId}/cancel`, {
      method: 'POST',
    })
    const cancelBody = await responseBody(cancelResponse)
    expect(cancelBody.data.status).toBe('CANCELLED')

    const repeatedCancelResponse = await request(
      `/orders/${cancelledOrder.orderId}/cancel`,
      { method: 'POST' },
    )
    expect(repeatedCancelResponse.status).toBe(409)
    const foreignCancelResponse = await request(
      `/orders/${cancelledOrder.orderId}/cancel`,
      { method: 'POST', token: otherUserToken },
    )
    expect(foreignCancelResponse.status).toBe(404)

    const { body: progressingBody } = await createConfirmedOrder()
    const progressingOrder = progressingBody.data

    await waitForStatus(progressingOrder.orderId, 'ACCEPTED')
    const lateCancelResponse = await request(
      `/orders/${progressingOrder.orderId}/cancel`,
      { method: 'POST' },
    )
    expect(lateCancelResponse.status).toBe(409)
    await waitForStatus(progressingOrder.orderId, 'PREPARING')
    await waitForStatus(progressingOrder.orderId, 'OUT_FOR_DELIVERY')
    const delivered = await waitForStatus(progressingOrder.orderId, 'DELIVERED')
    expect(delivered.status).toBe('DELIVERED')

    await new Promise((resolve) => setTimeout(resolve, 200))
    const stillCancelled = await Order.findById(cancelledOrder.orderId).lean()
    const stillDelivered = await Order.findById(progressingOrder.orderId).lean()
    expect(stillCancelled.status).toBe('CANCELLED')
    expect(stillDelivered.status).toBe('DELIVERED')
  }, 10000)
})
