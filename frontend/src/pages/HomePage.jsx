import { useState } from 'react'
import CartDrawer from '../components/CartDrawer'
import Header from '../components/Header'
import MenuCard from '../components/MenuCard'
import { getCuisineImage } from '../data/cuisineImages'
import { useCart } from '../hooks/useCart'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useMenu } from '../hooks/useMenu'

const PAGE_SIZE = 12

export default function HomePage() {
  const [city, setCity] = useState('Bengaluru')
  const [cuisine, setCuisine] = useState('')
  const [vegetarian, setVegetarian] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [cartOpen, setCartOpen] = useState(false)
  const { itemCount } = useCart()
  const debouncedSearch = useDebouncedValue(search)
  const offset = page * PAGE_SIZE
  const { items, total, categories, cities, loading, error } = useMenu({
    city,
    cuisine,
    vegetarian,
    search: debouncedSearch,
    limit: PAGE_SIZE,
    offset,
  })

  function updateFilter(update) {
    setPage(0)
    update()
  }

  const featuredDish = items[0]

  return (
    <div id="top" className="app-shell">
      <Header
        cities={cities}
        city={city}
        onCityChange={(value) => updateFilter(() => setCity(value))}
        search={search}
        onSearchChange={(value) => updateFilter(() => setSearch(value))}
        onCartOpen={() => setCartOpen(true)}
      />

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <span className="hero-kicker"><span className="kicker-line" /> A LITTLE MAGIC, A LOT OF FLAVOUR</span>
            <h1>Good food.<br /><span>Better mood.</span></h1>
            <p>Your next favourite meal is closer than you think. Find something lovely, made fresh around {city}.</p>
            <a className="hero-cta" href="#menu">Find your feel-good food <span aria-hidden="true">↗</span></a>
            <div className="hero-note">
              <span className="avatar-stack" aria-hidden="true"><i>☺</i><i>✿</i><i>♥</i></span>
              <span>Good things are cooking <b>in {city}</b></span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="hero-sticker"><span>made with</span><b>♡</b><span>goodness</span></div>
            {featuredDish ? (
              <div className="hero-food-card">
                <img
                  src={getCuisineImage(featuredDish.restaurant.cuisine)}
                  alt=""
                />
                <div className="hero-food-label">
                  <span>GOOD THINGS, FRESHLY MADE</span>
                  <strong>{featuredDish.name}</strong>
                  <small>{featuredDish.restaurant.name} · ₹{featuredDish.price}</small>
                </div>
              </div>
            ) : (
              <div className="hero-plate" aria-hidden="true"><span>✿</span><b>made fresh<br />for you</b></div>
            )}
            <span className="hero-sparkle sparkle-one" aria-hidden="true">✳</span>
            <span className="hero-sparkle sparkle-two" aria-hidden="true">✦</span>
          </div>
          <div className="hero-bottom-note"><span>01</span> A good day starts with a good bite <span>↓</span></div>
        </section>

        <section className="menu-section" id="menu">
          <div className="section-heading">
            <div>
              <span className="eyebrow">A MENU WITH A LITTLE MORE FEELING</span>
              <h2>Find your <span>kind of delicious.</span></h2>
              <p>Real dishes from the Twiggy Genie catalog, served up for {city}.</p>
            </div>
            <div className="menu-count">
              <span className="live-dot" />
              <span>{loading && items.length === 0 ? 'Finding good things...' : `${total} dishes to discover`}</span>
            </div>
          </div>

          <div className="menu-toolbar">
            <div className="category-list" aria-label="Filter by cuisine">
              <button className={`category-chip${!cuisine ? ' selected' : ''}`} type="button" onClick={() => updateFilter(() => setCuisine(''))}>Everything</button>
              {categories.map((category) => (
                <button
                  className={`category-chip${cuisine === category ? ' selected' : ''}`}
                  type="button"
                  key={category}
                  onClick={() => updateFilter(() => setCuisine(cuisine === category ? '' : category))}
                >
                  {category}
                </button>
              ))}
            </div>
            <button
              className={`veg-filter${vegetarian ? ' selected' : ''}`}
              type="button"
              aria-pressed={vegetarian}
              onClick={() => updateFilter(() => setVegetarian(!vegetarian))}
            >
              <span className="diet-marker is-veg"><span /></span>
              Veg only
            </button>
          </div>

          {error ? (
            <div className="menu-message error-message" role="alert">
              <span aria-hidden="true">!</span>
              <div><strong>We hit a little snag.</strong><p>{error}</p></div>
              <button type="button" onClick={() => updateFilter(() => setPage(0))}>Try again</button>
            </div>
          ) : loading && items.length === 0 ? (
            <div className="menu-message" role="status"><span className="loading-spinner" />Finding something lovely...</div>
          ) : items.length === 0 ? (
            <div className="menu-message">
              <span className="empty-menu-icon" aria-hidden="true">⌕</span>
              <div><strong>No dishes found just yet.</strong><p>Try another search or choose a different cuisine.</p></div>
              <button type="button" onClick={() => updateFilter(() => { setCuisine(''); setVegetarian(false); setSearch('') })}>Clear filters</button>
            </div>
          ) : (
            <>
              <div className="menu-grid">
                {items.map((dish, index) => <MenuCard key={dish.id} dish={dish} index={index} />)}
              </div>
              {items.length < total && (
                <div className="load-more-wrap">
                  <button className="load-more-button" type="button" onClick={() => setPage((currentPage) => currentPage + 1)} disabled={loading}>
                    {loading ? 'Finding more...' : 'Show me more'} <span aria-hidden="true">↓</span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-intro">
            <span className="eyebrow">THE GOOD STUFF, MADE SIMPLE</span>
            <h2>A little genie<br />goes a <span>long way.</span></h2>
            <p>From finding a dish to your very first bite, ordering should feel easy.</p>
          </div>
          <div className="how-steps">
            <article><span className="step-number">01</span><span className="step-icon" aria-hidden="true">⌕</span><h3>Find your craving</h3><p>Browse real menus from restaurants around your city.</p></article>
            <article><span className="step-number">02</span><span className="step-icon" aria-hidden="true">♡</span><h3>Pick your happy</h3><p>Add the dishes you love to your bag, one delicious bite at a time.</p></article>
            <article><span className="step-number">03</span><span className="step-icon" aria-hidden="true">✦</span><h3>Let the magic happen</h3><p>Your order is almost ready to make its way to your table.</p></article>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#top"><span className="brand-mark" aria-hidden="true">t</span><span>twiggy<span className="brand-accent">genie</span></span></a>
        <span>Good things are cooking.</span>
        <a href="#top">Back to the top ↑</a>
      </footer>

      <div className="mobile-cart-bar">
        <span>{itemCount} {itemCount === 1 ? 'item' : 'items'} in your bag</span>
        <button type="button" onClick={() => setCartOpen(true)}>View bag <span aria-hidden="true">↗</span></button>
      </div>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  )
}
