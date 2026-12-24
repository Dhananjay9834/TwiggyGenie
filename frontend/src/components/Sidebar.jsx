function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'TG'
}

function shortDate(value) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(value))
}

export default function Sidebar({
  user,
  orders,
  selectedOrderId,
  onNewChat,
  onOpenProfile,
  onSelectOrder,
  onLogout,
}) {
  return (
    <aside className="workspace-sidebar">
      <a className="brand sidebar-brand" href="/" aria-label="Twiggy Genie home">
        <span className="brand-mark" aria-hidden="true">t</span>
        <span>twiggy<span className="brand-accent">genie</span></span>
      </a>

      <button className="new-chat-button" type="button" onClick={onNewChat}>
        <span className="new-chat-icon" aria-hidden="true">＋</span>
        <span>New chat</span>
        <span className="new-chat-shortcut">⌘ K</span>
      </button>

      <div className="sidebar-section-title">
        <span>YOUR KITCHEN</span>
        <span aria-hidden="true">⌄</span>
      </div>
      <nav className="sidebar-nav" aria-label="Your account">
        <button type="button" onClick={() => document.getElementById('previous-orders')?.scrollIntoView({ behavior: 'smooth' })}>
          <span className="sidebar-nav-icon" aria-hidden="true">▤</span>
          Previous orders
          <span className="nav-count">{orders.length}</span>
        </button>
        <button type="button" onClick={onOpenProfile}>
          <span className="sidebar-nav-icon" aria-hidden="true">◉</span>
          My profile
        </button>
      </nav>

      <div className="sidebar-section-title order-section-title">
        <span>RECENT ORDERS</span>
      </div>
      <div className="sidebar-orders" id="previous-orders">
        {orders.length === 0 ? (
          <p className="sidebar-empty">Your first delicious order is just around the corner.</p>
        ) : orders.slice(0, 5).map((order) => (
          <button
            key={order.orderId}
            className={`sidebar-order${selectedOrderId === order.orderId ? ' selected' : ''}`}
            type="button"
            onClick={() => onSelectOrder(order.orderId)}
          >
            <span className="sidebar-order-icon" aria-hidden="true">↗</span>
            <span className="sidebar-order-copy">
              <strong>{order.restaurant.name}</strong>
              <small>{shortDate(order.createdAt)} · ₹{order.total}</small>
            </span>
            <span className={`order-status-dot status-${order.status.toLowerCase().replaceAll('_', '-')}`} aria-label={order.status} />
          </button>
        ))}
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-tip">
          <span aria-hidden="true">✦</span>
          <p><strong>A little tip</strong><br />Tell Genie what you love — and what to leave out.</p>
        </div>
        <div className="sidebar-user">
          <span className="user-avatar">{initials(user.name)}</span>
          <span className="sidebar-user-info"><strong>{user.name}</strong><small>{user.city}</small></span>
          <button type="button" className="sidebar-logout" onClick={onLogout} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </div>
    </aside>
  )
}
