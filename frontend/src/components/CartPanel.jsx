import { useCart } from '../hooks/useCart'

const progressStages = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
const stageLabels = ['Placed', 'Accepted', 'Preparing', 'On the way', 'Delivered']

function OrderProgress({ order, onCancel }) {
  const cancelled = order.status === 'CANCELLED'
  const currentIndex = progressStages.indexOf(order.status)
  return (
    <section className="order-tracker" aria-label="Order tracking">
      <div className="panel-section-heading">
        <div><span className="workspace-eyebrow">ORDER TRACKING</span><h3>Your order is in motion</h3></div>
        <span className={`tracker-status ${cancelled ? 'cancelled' : ''}`}>{order.status.replaceAll('_', ' ')}</span>
      </div>
      <p className="tracker-restaurant">{order.restaurant.name} <span>·</span> #{order.orderId.slice(-6).toUpperCase()}</p>
      {cancelled ? (
        <div className="cancelled-note"><span aria-hidden="true">×</span> This order was cancelled.</div>
      ) : (
        <ol className="progress-list">
          {progressStages.map((stage, index) => {
            const complete = index <= currentIndex
            return (
              <li className={complete ? 'stage-complete' : ''} key={stage}>
                <span className="progress-marker">{complete ? '✓' : ''}</span>
                <span>{stageLabels[index]}</span>
              </li>
            )
          })}
        </ol>
      )}
      <div className="tracker-footer">
        <span>Total <strong>₹{order.total}</strong></span>
        {order.status === 'PLACED' && <button type="button" onClick={() => onCancel(order)}>Cancel order</button>}
      </div>
    </section>
  )
}

export default function CartPanel({
  preview,
  highValueSecondConfirmation,
  selectedOrder,
  onPreview,
  onConfirm,
  onCancelOrder,
  onCartChanged,
  busy,
}) {
  const { items, restaurant, subtotal, loading, error, updateQuantity } = useCart()
  const deliveryFee = items.length ? (preview?.deliveryFee ?? 40) : 0
  const total = preview?.total ?? subtotal + deliveryFee

  async function changeQuantity(item, quantity) {
    try {
      await updateQuantity(item.itemId, quantity)
      onCartChanged()
    } catch {
      // The cart provider exposes the request error beside the cart controls.
    }
  }

  return (
    <aside className="right-panel">
      <section className="cart-panel">
        <div className="panel-section-heading cart-heading">
          <div><span className="workspace-eyebrow">YOUR ORDER</span><h2>Your cart <span>{items.reduce((count, item) => count + item.quantity, 0)}</span></h2></div>
          <span className="cart-spark" aria-hidden="true">✳</span>
        </div>

        {restaurant ? (
          <div className="cart-restaurant"><span className="restaurant-icon" aria-hidden="true">⌂</span><span><strong>{restaurant.name}</strong><small>{restaurant.city}</small></span><span className={`open-indicator${restaurant.isOpen ? '' : ' closed'}`}><i /> {restaurant.isOpen ? 'Open' : 'Closed'}</span></div>
        ) : <p className="cart-hint">Your selected dishes will gather here.</p>}

        {loading && items.length === 0 ? (
          <div className="cart-loading"><span className="button-spinner" /> Checking your cart...</div>
        ) : items.length === 0 ? (
          <div className="cart-empty">
            <span aria-hidden="true">✧</span>
            <strong>A little room for something lovely.</strong>
            <p>Tell Genie what you’re craving to get started.</p>
          </div>
        ) : (
          <div className="cart-lines">
            {items.map((item) => (
              <article className="cart-line" key={item.itemId}>
                <span className={`diet-marker ${item.dish.vegType === 'veg' ? 'is-veg' : ''}`} aria-label={item.dish.vegType} ><span /></span>
                <div className="cart-line-main"><strong>{item.dish.name}</strong><small>₹{item.unitPrice} each</small></div>
                <div className="cart-line-actions">
                  <div className="cart-quantity">
                    <button type="button" aria-label={`Remove one ${item.dish.name}`} onClick={() => changeQuantity(item, item.quantity - 1)} disabled={busy}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label={`Add one ${item.dish.name}`} onClick={() => changeQuantity(item, item.quantity + 1)} disabled={busy}>+</button>
                  </div>
                  <strong>₹{item.lineTotal}</strong>
                </div>
              </article>
            ))}
          </div>
        )}

        {error && <div className="cart-error" role="alert">{error}</div>}

        <div className="cart-totals">
          <div><span>Subtotal</span><strong>₹{subtotal}</strong></div>
          <div><span>Delivery fee</span><strong>₹{deliveryFee}</strong></div>
          <div className="cart-grand-total"><span>Total</span><strong>₹{total}</strong></div>
        </div>

        <button className="preview-button" type="button" onClick={onPreview} disabled={busy || loading || items.length === 0}>
          <span>Preview order</span><span aria-hidden="true">↗</span>
        </button>
        {preview && (
          <div className="preview-confirm">
            <p>{highValueSecondConfirmation ? 'Your order is over ₹2,000. Please confirm once more to place it.' : 'Your complete preview is ready. Nothing is placed until you confirm.'}</p>
            <button type="button" onClick={onConfirm} disabled={busy}>
              {busy ? 'One moment...' : highValueSecondConfirmation ? 'Confirm again' : 'Confirm order'}
              {!busy && <span aria-hidden="true">✓</span>}
            </button>
          </div>
        )}
        <p className="cart-safety-note"><span aria-hidden="true">♢</span> Your cart is checked against your dietary preferences before checkout.</p>
      </section>

      {selectedOrder && <OrderProgress order={selectedOrder} onCancel={onCancelOrder} />}
    </aside>
  )
}
