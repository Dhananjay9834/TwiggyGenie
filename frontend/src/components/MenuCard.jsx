import { useState } from 'react'
import { useCart } from '../hooks/useCart'
import { getCuisineImage } from '../data/cuisineImages'

export default function MenuCard({ dish, index }) {
  const { addItem, items } = useCart()
  const [error, setError] = useState('')
  const quantity = items.find((item) => item.dish.id === dish.id)?.quantity ?? 0

  async function handleAdd() {
    setError('')
    try {
      await addItem(dish.id)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <article className="menu-card">
      <div className="dish-image-wrap">
        <img
          className="dish-image"
          src={getCuisineImage(dish.restaurant.cuisine)}
          alt=""
          loading={index < 4 ? 'eager' : 'lazy'}
        />
        <span className={`diet-marker ${dish.vegType === 'veg' ? 'is-veg' : ''}`} aria-label={dish.vegType === 'veg' ? 'Vegetarian' : 'Non-vegetarian'}>
          <span />
        </span>
        {dish.jainFriendly && <span className="dish-tag">Jain friendly</span>}
      </div>
      <div className="dish-details">
        <div className="dish-title-row">
          <h3>{dish.name}</h3>
          <span className="dish-rating"><span aria-hidden="true">★</span> {dish.rating.toFixed(1)}</span>
        </div>
        <p className="dish-restaurant">{dish.restaurant.name} <span>·</span> {dish.restaurant.cuisine}</p>
        <div className="dish-footer">
          <span className="dish-price">₹{dish.price}</span>
          <span className="prep-time"><span aria-hidden="true">◷</span> {dish.prepMinutes} min</span>
          <button
            className={`add-button${quantity ? ' has-quantity' : ''}`}
            type="button"
            onClick={handleAdd}
            aria-label={`Add ${dish.name} to bag`}
          >
            {quantity ? `+ ${quantity} added` : 'Add'} <span aria-hidden="true">+</span>
          </button>
        </div>
        {error && <p className="cart-error" role="alert">{error}</p>}
      </div>
    </article>
  )
}
