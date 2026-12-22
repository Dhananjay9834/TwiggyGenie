import { useCallback, useMemo, useState } from 'react'
import { CartContext } from './cartContext'

export function CartProvider({ children }) {
  const [cart, setCart] = useState({})

  const addItem = useCallback((dish) => {
    setCart((currentCart) => {
      const currentItem = currentCart[dish.id]
      return {
        ...currentCart,
        [dish.id]: {
          dish,
          quantity: (currentItem?.quantity ?? 0) + 1,
        },
      }
    })
  }, [])

  const updateQuantity = useCallback((dishId, quantity) => {
    setCart((currentCart) => {
      if (quantity <= 0) {
        const nextCart = { ...currentCart }
        delete nextCart[dishId]
        return nextCart
      }

      const currentItem = currentCart[dishId]
      if (!currentItem) return currentCart

      return {
        ...currentCart,
        [dishId]: { ...currentItem, quantity },
      }
    })
  }, [])

  const clearCart = useCallback(() => setCart({}), [])
  const items = Object.values(cart)
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)
  const subtotal = items.reduce(
    (total, item) => total + item.dish.price * item.quantity,
    0,
  )

  const value = useMemo(
    () => ({ items, itemCount, subtotal, addItem, updateQuantity, clearCart }),
    [items, itemCount, subtotal, addItem, updateQuantity, clearCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
