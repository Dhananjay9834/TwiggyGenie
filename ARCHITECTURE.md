# Twiggy Genie Architecture

This document describes the checked-in implementation. The API, agent, and
MCP server are designed for local development; this repository does not include
a deployed environment.

## System overview

```mermaid
flowchart LR
  Browser["React browser app"]
  Vite["Vite dev server<br/>localhost:5173"]
  API["Express API<br/>/api"]
  Agent["Genie agent<br/>intent + conversation state"]
  Gemini["Gemini API"]
  MCPClient["MCP client"]
  MCP["Twiggy MCP server<br/>Streamable HTTP /mcp"]
  Services["Commerce services"]
  Mongo[("MongoDB<br/>Mongoose models")]

  Browser --> Vite
  Vite -->|"proxy /api"| API
  API --> Agent
  Agent --> Gemini
  Agent --> MCPClient
  MCPClient --> MCP
  API --> Services
  MCP --> Services
  Services --> Mongo
  API --> Mongo
```

In the combined backend process, the Express API and MCP endpoint share the
same listener and database connection. The MCP server can also be started as a
standalone process on port `5001` by default.

## Frontend architecture

- The frontend is a React application served by Vite.
- `frontend/src/pages` composes page-level UI; `components`, `hooks`, and
  `context` provide shared UI, behavior, and application state.
- `frontend/src/services` contains the HTTP client. During development, Vite
  proxies `/api` requests to `http://localhost:5000`.
- Sign-up and login use the backend's HttpOnly `twiggy_access` cookie.
  Authenticated API clients may instead send a bearer JWT.
- The browser stores conversation IDs/history for multi-turn chat. The
  authoritative Genie conversation/confirmation state is held server-side.

## Commerce API architecture

The Express application in `backend/src/app.js` installs security headers,
CORS, JSON parsing, rate limiting, routes, and centralized error handling.
Routes delegate to controllers; controllers call shared service modules.
Mongoose models persist users, restaurants, dishes, carts, and orders.

The API exposes health, authentication/profile, restaurant search/details,
menus, cart, order, and agent-chat routes under `/api`. Restaurant/menu
catalogue reads are public; user cart and order routes require authentication.
Order placement through REST uses:

1. `POST /api/orders/preview` to create a server-priced preview.
2. `POST /api/orders` with its confirmation ID, delivery address, and
   confirmation stage.

The REST endpoint and MCP tools use the same order service and order-status
simulator.

## MCP server architecture

`backend/mcp/src/server.ts` creates the authenticated Streamable HTTP endpoint.
It registers one tool server from `backend/mcp/src/tools.ts`; each tool
validates inputs and outputs with Zod and delegates to shared Commerce
services. In the combined backend, it is mounted at `/mcp`; standalone mode
defaults to `http://127.0.0.1:5001/mcp`.

The eight tools are:

| Tool | Responsibility |
|---|---|
| `search_restaurants` | Search by city, cuisine, diet, price, rating, spice, and optional ETA |
| `get_menu` | Return menu data and dietary/allergen compatibility |
| `add_to_cart` | Add, set quantity, or remove a cart item |
| `view_cart` | Read the authenticated user's cart and server totals |
| `preview_order` | Snapshot the cart and issue a one-use confirmation |
| `place_order` | Revalidate and place a previewed order |
| `track_order` | Read an order owned by the authenticated user |
| `cancel_order` | Cancel an eligible order owned by the authenticated user |

## Agent tool-calling workflow

```mermaid
sequenceDiagram
  participant U as User
  participant UI as React UI
  participant API as Express /api/agent/chat
  participant A as Agent service
  participant G as Gemini intent extractor
  participant M as Authenticated MCP tools
  participant DB as MongoDB

  U->>UI: Natural-language request
  UI->>API: Message + optional conversationId
  API->>A: Message + authenticated profile + callTool
  A->>G: Message + limited conversation context
  G-->>A: Validated structured intent
  A->>M: Search, menu, cart, preview, or lifecycle calls
  M->>DB: Shared Commerce service operations
  DB-->>M: Persisted catalogue/cart/order data
  M-->>A: Structured tool results
  A-->>API: Response + sanitized tool trace
  API-->>UI: Assistant message, data, and tool trace
  UI-->>U: Show recommendation or preview
  U->>UI: Explicit confirmation message
  UI->>API: Follow-up message + same conversationId
  API->>A: Reuse server-side pending confirmation
  A->>M: place_order after revalidation
  M-->>A: Order result
  A-->>UI: Placement result
```

Intent extraction is performed by Gemini. Restaurant descriptions are treated
as untrusted catalogue data and are not included in the Gemini intent prompt.
Commerce operations are performed through authenticated MCP tools rather than
direct model/database calls from the agent.

## Authentication and user isolation

- Signup/login create an HS256 JWT with a user subject, issuer, audience, and
  expiry. The browser receives it as an HttpOnly, SameSite cookie.
- Protected REST routes verify the token and load the user record. API clients
  may use `Authorization: Bearer <JWT>`.
- The MCP bearer verifier validates the token and derives user ID, address,
  diet, allergens, and budget from the persisted user. Tool inputs cannot
  select another user.
- Cart reads/mutations and order reads/cancellation are scoped to that user.
- `POST /api/eval/token` is a development/test helper, rate-limited to 10
  requests per 15 minutes. It is disabled in production unless
  `ENABLE_EVAL_TOKEN=true`.

## Confirmation ID lifecycle

```mermaid
stateDiagram-v2
  [*] --> Previewed: preview_order / POST /orders/preview
  Previewed --> AwaitingSecond: first confirmation and total > ₹2,000
  Previewed --> Placed: confirmation and total <= ₹2,000
  AwaitingSecond --> Placed: second confirmation
  Previewed --> Rejected: expired / foreign / stale cart or price
  Placed --> Rejected: reused confirmation
```

- A preview snapshots the current cart, prices, and total; confirmation expires
  after 10 minutes.
- MongoDB stores a hash of the confirmation ID, its owner, preview snapshot,
  expiry, stage, and consumption status.
- Placement checks owner, expiry, cart/price snapshot, current availability,
  and profile constraints before atomically consuming the confirmation.
- Totals above ₹2,000 require a first and then a second confirmation.
- The agent retains its pending confirmation in user-scoped, process-local
  conversation state. The browser-facing agent preview omits the raw ID; the
  REST preview endpoint returns it to its authenticated caller.
- Cart validation and confirmation consumption are separate database
  operations. Concurrent cart-edit/order-placement serialization is a known
  area for further hardening; see `docs/security-audit-report.md`.

## Order lifecycle

An accepted placement creates a `PLACED` order snapshot. The simulator advances
orders through:

`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`

Cancellation is supported only while status is `PLACED`; `CANCELLED` is
terminal. `ORDER_STATUS_DELAY_MS` controls the simulator interval. Pending
orders are resumed when the backend starts.

## Guardrails

- Saved diet and allergen restrictions are merged with request constraints;
  the more restrictive diet is applied.
- Unknown/incomplete allergen information fails closed. Allergen names are
  normalized for supported synonyms (the mapping is in
  `backend/src/services/dietary.service.js`).
- Cart additions and order placement validate dish compatibility and restaurant
  availability against current data.
- Prices and totals are calculated from catalogue/database values, not trusted
  client prices. Preview snapshots are revalidated before placement.
- Budget and delivery ETA constraints are applied during search. ETA uses
  catalogue coordinates, estimated road distance, assumed speed, and prep
  time; it is an estimate, not a delivery guarantee.
- Restaurant descriptions are untrusted data and are not used as system
  instructions.
- Request bodies and MCP tool inputs are schema-validated; traces sanitize
  confirmation IDs, tokens, and delivery addresses.

## Evaluation architecture and observed state

`evals/run.mjs` reads `data/twiggy_genie_v1/intents.json`, sends all 40 sample
intents through the authenticated agent endpoint when the service is
available, and runs 11 additional live scenarios. Agent tool traces and direct
Commerce/MCP calls are recorded in the JSON report; the runner also writes a
Markdown report and a terminal summary.

The latest recorded run is **blocked**, not a pass: the API health request
returned `fetch failed`, so **0 of 51 tasks executed and 51 were skipped**.
The evaluation report does not claim food-safety or security metrics from that
run. Estimated model API cost is unavailable because the agent endpoint does
not expose provider token usage/billing metadata. See
`evals/results/evaluation-report.md`.
