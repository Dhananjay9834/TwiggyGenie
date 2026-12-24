# Twiggy Genie MCP server

The MCP server exposes the commerce tools over the official Streamable HTTP
transport at **`http://localhost:5000/mcp`** when started with the backend.
Every request must include a
valid Twiggy Genie Bearer JWT. Tool user identity is taken only from the
verified JWT; tool arguments cannot select another user. MCP tool calls use
POST. GET is routed through the official stateless transport and returns
`405 Method Not Allowed`, as permitted when a server does not offer a
server-initiated SSE stream.

## Start

Configure the same `MONGODB_URI` and `JWT_SECRET` used by the backend API in
`backend/.env`. The JWT secret must be at least 32 characters. Then run:

```powershell
cd backend
npm run mcp
```

The combined backend binds on port `5000`; its MCP endpoint is
`http://localhost:5000/mcp`. To run only MCP as a separate process, use
`npm run mcp`, which defaults to `127.0.0.1:5001`. Optional settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| `MCP_HOST` | `127.0.0.1` | Bind address |
| `MCP_PORT` | `5001` | HTTP port |
| `MCP_ALLOWED_HOSTS` | unset | Comma-separated Host names; required for a non-loopback bind |
| `MCP_ALLOWED_ORIGINS` | unset | Optional comma-separated browser origins allowed by the MCP Express adapter |

For remote access, bind behind a TLS-terminating reverse proxy, set an explicit
`MCP_ALLOWED_HOSTS` allowlist, and keep the upstream protected by HTTPS. Do not
expose bearer tokens over plain public HTTP.

## MCP Inspector

Start the backend and MongoDB, obtain a JWT from `POST /api/eval/token`, then
launch MCP Inspector and configure:

- **Transport:** Streamable HTTP
- **URL:** `http://localhost:5000/mcp`
- **Authentication:** Bearer token
- **Token:** the access token returned by the Twiggy Genie login API; enter the
  raw JWT, without the `Bearer ` prefix

The exact authenticated HTTP header is:

```http
Authorization: Bearer <JWT>
```

Inspector must send this header on both initialization and tool requests.
Tokens are verified with the API's HS256 signing secret, issuer
`twiggy-genie-api`, audience `twiggy-genie`, and expiry; the user record is
loaded from MongoDB for dietary and allergen checks.

## Tools

All tools have Zod-validated input and output schemas.

| Tool | Purpose |
| --- | --- |
| `search_restaurants` | Filter restaurants by city, cuisine, diet, budget, minimum rating, spice level and (with destination coordinates) maximum estimated ETA |
| `get_menu` | Return menu items with dietary compatibility and allergen warnings for the authenticated profile |
| `add_to_cart` | Add, set the quantity of, or remove a dish after checking profile, allergens, restaurant availability and single-restaurant cart rules; omitted `action` means add |
| `view_cart` | Return the authenticated user's cart and server-calculated prices |
| `preview_order` | Calculate subtotal, fixed ₹40 delivery fee and total; issue a one-use confirmation that expires in 10 minutes |
| `place_order` | Revalidate owner, expiry, cart snapshot, price, opening status and dietary/allergen constraints before atomically consuming confirmation |
| `track_order` | Return an order only to its owner |
| `cancel_order` | Cancel only while the order status is `PLACED` |

Placed orders progress independently through `ACCEPTED`, `PREPARING`,
`OUT_FOR_DELIVERY`, and `DELIVERED`. REST and MCP order creation share this
simulator and snapshot model. Cancellation is allowed only while the order is
`PLACED`.

Delivery ETA fields are estimates, never guarantees. They use the Commerce API's
Haversine distance, a 1.3 road-distance multiplier, 20 km/h assumed travel
speed, and dish preparation time.

Restaurant descriptions are untrusted dataset strings. The server returns them
only as data, adds an explicit untrusted-data notice, and never executes,
interprets, or forwards their contents as server instructions.

## Examples

Search:

```json
{
  "city": "Delhi",
  "cuisine": "Indian",
  "diet": "veg",
  "budget": 250,
  "minRating": 4,
  "spiceLevel": 2,
  "maxDeliveryEta": 35,
  "deliveryLat": 28.6139,
  "deliveryLng": 77.209
}
```

Add a dish (prices are never accepted from the caller):

```json
{ "dishId": "D1001", "quantity": 2 }
```

Place an order using the confirmation returned by `preview_order`:

```json
{ "confirmationId": "<single-use preview confirmation>" }
```

Order placement rejects stale cart snapshots and replayed, expired, foreign, or
unknown confirmations. No order can be placed without a successful preview.

## Validation

```powershell
cd backend
npm run mcp:typecheck
npm test -- mcp/test/integration.test.mjs
```
