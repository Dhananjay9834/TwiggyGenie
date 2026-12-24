import { useEffect } from 'react'
import { useCart } from '../hooks/useCart'

export default function CartDrawer({ open, onClose }) {
  const { items, restaurant, subtotal, error, updateQuantity } = useCart()

  async function changeQuantity(itemId, quantity) {
    try {
      await updateQuantity(itemId, quantity)
    } catch {
      // The cart error is rendered in the drawer.
    }
  }

  useEffect(() => {
    if (!open) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="drawer-heading">
          <div>
            <span className="eyebrow">YOUR ORDER</span>
            <h2 id="cart-title">Your bag <span>({items.reduce((count, item) => count + item.quantity, 0)})</span></h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close cart">×</button>
        </div>

        {items.length === 0 ? (
          <div className="empty-cart">
            <span className="empty-cart-icon" aria-hidden="true">✳</span>
            <h3>Your bag is taking a breather</h3>
            <p>Add a dish you love and it’ll show up here.</p>
            <button type="button" className="primary-button" onClick={onClose}>Explore the menu</button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map(({ itemId, dish, quantity }) => (
                <div className="cart-item" key={itemId}>
                  <div className="cart-item-info">
                    <span className={`diet-marker cart-diet-marker ${dish.vegType === 'veg' ? 'is-veg' : ''}`} aria-hidden="true"><span /></span>
                    <div>
                      <h3>{dish.name}</h3>
                      <p>{restaurant?.name}</p>
                    </div>
                  </div>
                  <div className="cart-item-controls">
                    <div className="quantity-control">
                      <button type="button" onClick={() => changeQuantity(itemId, quantity - 1)} aria-label={`Remove one ${dish.name}`}>−</button>
                      <span>{quantity}</span>
                      <button type="button" onClick={() => changeQuantity(itemId, quantity + 1)} aria-label={`Add one ${dish.name}`}>+</button>
                    </div>
                    <span className="cart-item-price">₹{dish.price * quantity}</span>
                  </div>
                </div>
              ))}
            </div>
            {error && <div className="cart-error" role="alert">{error}</div>}
            <div className="cart-summary">
              <div><span>Subtotal</span><strong>₹{subtotal}</strong></div>
              <p>Delivery and taxes are shown at checkout.</p>
              <button className="primary-button checkout-button" type="button" disabled>
                Checkout <span>₹{subtotal}</span>
              </button>
              <span className="checkout-note">Checkout will be available soon</span>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
