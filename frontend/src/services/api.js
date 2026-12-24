import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
})

export function signup(input) {
  return api.post('/auth/signup', input)
}

export function login(input) {
  return api.post('/auth/login', input)
}

export function logout() {
  return api.post('/auth/logout')
}

export function getProfile() {
  return api.get('/auth/me')
}

export function updateProfile(input) {
  return api.put('/auth/profile', input)
}

export async function getMenu(params, options = {}) {
  const response = await api.get('/menu', { params, signal: options.signal })
  return response.data
}

export function getCart() {
  return api.get('/cart')
}

export function addCartItem(input) {
  return api.post('/cart/items', input)
}

export function updateCartItem(itemId, input) {
  return api.put(`/cart/items/${encodeURIComponent(itemId)}`, input)
}

export function removeCartItem(itemId) {
  return api.delete(`/cart/items/${encodeURIComponent(itemId)}`)
}

export function chatWithGenie(input) {
  return api.post('/agent/chat', input, { timeout: 120000 })
}

export function getOrders() {
  return api.get('/orders')
}

export function getOrder(orderId) {
  return api.get(`/orders/${encodeURIComponent(orderId)}`)
}

export function cancelOrder(orderId) {
  return api.post(`/orders/${encodeURIComponent(orderId)}/cancel`)
}

export async function getHealth(options = {}) {
  const response = await api.get('/health', { signal: options.signal })
  return response.data
}

export function getApiErrorMessage(error) {
  return (
    error.response?.data?.error?.message ||
    (error.code === 'ECONNABORTED'
      ? 'The request took too long. Please try again.'
      : 'We could not reach Twiggy Genie right now. Please try again.')
  )
}
