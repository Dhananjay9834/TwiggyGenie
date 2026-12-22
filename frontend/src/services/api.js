import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
  },
})

export async function getMenu(params, options = {}) {
  const response = await api.get('/menu', { params, signal: options.signal })
  return response.data
}

export async function getHealth(options = {}) {
  const response = await api.get('/health', { signal: options.signal })
  return response.data
}

export function getApiErrorMessage(error) {
  return (
    error.response?.data?.error?.message ||
    (error.code === 'ECONNABORTED'
      ? 'The menu request took too long. Please try again.'
      : 'We could not reach the menu right now. Please try again.')
  )
}
