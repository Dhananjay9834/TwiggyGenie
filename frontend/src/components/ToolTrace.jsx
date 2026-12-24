const toolNames = {
  search_restaurants: 'Restaurant search',
  get_menu: 'Menu lookup',
  add_to_cart: 'Cart update',
  view_cart: 'Cart review',
  preview_order: 'Order preview',
  place_order: 'Order placement',
  track_order: 'Order tracking',
  cancel_order: 'Order cancellation',
}

function formatPayload(value) {
  if (value === undefined) return 'Not recorded for this tool call.'
  return JSON.stringify(value, null, 2)
}

export default function ToolTrace({ items = [] }) {
  if (!items.length) return null

  return (
    <details className="tool-trace">
      <summary><span className="trace-pulse" /> Genie checked {items.length} {items.length === 1 ? 'thing' : 'things'} <span aria-hidden="true">⌄</span></summary>
      <div className="trace-list">
        {items.map((item, index) => (
          <div className="trace-entry" key={`${item.name}-${index}`}>
            <div className="trace-row">
              <span className={`trace-status ${item.status === 'success' ? 'trace-success' : 'trace-failure'}`} aria-hidden="true">{item.status === 'success' ? '✓' : '!'}</span>
              <span className="trace-copy"><strong>{item.activity || toolNames[item.name] || item.name}</strong><small>{toolNames[item.name] || item.name}</small></span>
              <span className="trace-duration">{item.durationMs} ms</span>
            </div>
            <details className="trace-payload">
              <summary>View arguments and actual result</summary>
              <div className="trace-payload-content">
                <section>
                  <strong>Arguments</strong>
                  <pre>{formatPayload(item.arguments)}</pre>
                </section>
                <section>
                  <strong>Result</strong>
                  <pre>{formatPayload(item.result)}</pre>
                </section>
              </div>
            </details>
          </div>
        ))}
      </div>
    </details>
  )
}
