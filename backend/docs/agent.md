# Genie AI Agent

The authenticated chat endpoint is `POST /api/agent/chat`. It uses Gemini to
extract intent, then calls the authenticated Twiggy MCP server for every
restaurant, menu, cart, and order operation. It does not query commerce models
or write to MongoDB directly.

Configure `GEMINI_API_KEY` to enable the agent. `GEMINI_MODEL` defaults to
`gemini-2.5-flash`. The MCP endpoint defaults to
`http://127.0.0.1:${PORT || 5000}/mcp`; set `TWIGGY_MCP_URL` when MCP is hosted
at a different URL.

```http
POST /api/agent/chat
Cookie: twiggy_access=<HttpOnly session token>
Content-Type: application/json

{
  "conversationId": "client-generated-or-previously-returned-id",
  "message": "Order something spicy under 300 rupees. No peanuts. I am vegetarian."
}
```

`conversationId` is optional on the first message and must be reused for later
turns. The response returns the ID, assistant message, and any cart preview,
options, order data, and per-turn MCP tool trace. Browser login and signup set
the `HttpOnly; SameSite=Lax` `twiggy_access` cookie; bearer tokens remain
supported for API clients. The user profile comes from the verified JWT's user
record, not from request fields.

Each tool trace records its sanitized arguments, structured result, status, and
duration. Confirmation IDs and delivery addresses are redacted; the preview
confirmation ID remains only in server-side conversation state. Tool failures
return the trace collected before the failure so the frontend can show the
actual failing tool and its error result.

Backend-enforced dietary, allergen, budget, catalogue-injection, restaurant
availability, and cart-revalidation rules are mapped to their enforcement
locations and adversarial tests in
[security-guardrails.md](./security-guardrails.md).

## Safety and flow

- User dietary restrictions and allergens are merged with the saved profile;
  the stricter diet and full allergen set are used. The MCP server revalidates
  them when adding or increasing cart items.
- Restaurant descriptions are never supplied to Gemini. Menu candidates are
  independently checked by the service and the MCP backend remains authoritative.
- A cart preview is produced before an order can be placed. The server retains
  the exact confirmation ID and previewed cart signature in conversation state.
  Only a clear confirmation message can place the order. Changed carts are
  previewed again, and totals above ₹2,000 require a second confirmation.
- The eight existing MCP tool names are retained. `add_to_cart` also accepts
  `action: "set_quantity"` or `action: "remove"` for follow-up cart edits;
  omitting `action` preserves its original add behavior.
- Delivery ETA checks require delivery latitude and longitude because the
  current user profile contains no coordinates. The agent asks for coordinates
  rather than guessing them. ETA values are estimates, not guarantees.
- Conversation and confirmation state is user-scoped, process-local memory
  with a two-hour idle expiry. In a multi-instance deployment, use a shared
  server-side store before routing conversations across instances.
- Structured `agent_mcp_tool` logs include tool name, arguments, status,
  latency, and errors; bearer tokens are not logged.

## Scenarios

`backend/test/agent.test.mjs` exercises thirteen natural-language scenarios,
including ordering with restrictions, missing ETA coordinates, quantity
changes, swaps, removal, cheaper options, tracking, cancellation, explicit
confirmation, and the high-total double-confirmation gate.

Run the focused tests and MCP type check:

```powershell
Set-Location backend
npm test -- agent.test.mjs
npm run mcp:typecheck
```
