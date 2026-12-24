import { useCallback, useEffect, useMemo, useState } from 'react'
import { CartContext } from './cartContext'
import {
  addCartItem as addCartItemRequest,
  getApiErrorMessage,
  getCart as getCartRequest,
  removeCartItem as removeCartItemRequest,
  updateCartItem as updateCartItemRequest,
} from '../services/api'

const emptyCart = { restaurant: null, items: [], subtotal: 0, total: 0 }

export function CartProvider({ children, userId }) {
  const [cart, setCart] = useState(emptyCart)
  const [loading, setLoading] = useState(Boolean(userId))
  const [error, setError] = useState('')

  const refreshCart = useCallback(async () => {
    if (!userId) {
      setCart(emptyCart)
      return emptyCart
    }
    setLoading(true)
    setError('')
    try {
      const response = await getCartRequest()
      const nextCart = response.data.data
      setCart(nextCart)
      return nextCart
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    getCartRequest()
      .then((response) => {
        if (active) setCart(response.data.data)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  const addItem = useCallback(async (dishId, quantity = 1) => {
    setError('')
    try {
      const response = await addCartItemRequest({ dishId, quantity })
      setCart(response.data.data)
      return response.data.data
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [])

  const updateQuantity = useCallback(async (itemId, quantity) => {
    setError('')
    try {
      const response = quantity <= 0
        ? await removeCartItemRequest(itemId)
        : await updateCartItemRequest(itemId, { quantity })
      setCart(response.data.data)
      return response.data.data
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [])

  const clearCart = useCallback(async () => {
    setError('')
    try {
      for (const item of cart.items || []) {
        await removeCartItemRequest(item.itemId)
      }
      setCart(emptyCart)
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [cart.items])

  const value = useMemo(() => {
    const items = cart.items || []
    const itemCount = items.reduce((total, item) => total + item.quantity, 0)
    return {
      ...cart,
      items,
      itemCount,
      loading,
      error,
      addItem,
      updateQuantity,
      refreshCart,
      clearCart,
      clearError: () => setError(''),
    }
  }, [cart, loading, error, addItem, updateQuantity, refreshCart, clearCart])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
