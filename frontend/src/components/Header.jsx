import { useState } from 'react'
import { useCart } from '../hooks/useCart'

export default function Header({ cities, city, onCityChange, search, onSearchChange, onCartOpen }) {
  const { itemCount } = useCart()
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <>
      <div className="announcement">
        <span className="announcement-sparkle" aria-hidden="true">✦</span>
        Good food, good mood. A little magic is on its way.
      </div>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Twiggy Genie home">
          <span className="brand-mark" aria-hidden="true">t</span>
          <span>twiggy<span className="brand-accent">genie</span></span>
        </a>

        <label className="location-select">
          <span className="location-pin" aria-hidden="true">⌖</span>
          <span className="location-copy">
            <span className="location-caption">Delivering to</span>
            <select value={city} onChange={(event) => onCityChange(event.target.value)} aria-label="Choose delivery city">
              {cities.includes(city) ? null : <option value={city}>{city}</option>}
              {cities.map((cityName) => <option key={cityName} value={cityName}>{cityName}</option>)}
            </select>
          </span>
          <span className="select-chevron" aria-hidden="true">⌄</span>
        </label>

        <nav className="desktop-nav" aria-label="Main navigation">
          <a className="nav-active" href="#menu">Explore</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        <div className="header-actions">
          <div className={`header-search${searchOpen ? ' search-open' : ''}`}>
            <button
              className="search-toggle"
              type="button"
              onClick={() => setSearchOpen((isOpen) => !isOpen)}
              aria-label={searchOpen ? 'Close search' : 'Open search'}
              aria-expanded={searchOpen}
            >
              <span aria-hidden="true">{searchOpen ? '×' : '⌕'}</span>
            </button>
            <input
              type="search"
              placeholder="Find your next favourite..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              aria-label="Search dishes and restaurants"
            />
          </div>
          <button className="cart-button" type="button" onClick={onCartOpen} aria-label={`Open cart, ${itemCount} items`}>
            <span className="bag-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M5.5 8.5h13l1 12h-15l1-12Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                <path d="M9 9V6a3 3 0 0 1 6 0v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </span>
            <span className="cart-label">Your bag</span>
            <span className="cart-count">{itemCount}</span>
          </button>
        </div>
      </header>
    </>
  )
}
