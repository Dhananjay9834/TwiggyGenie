# Order management API

All order routes require `Authorization: Bearer <JWT>`. Orders are scoped to the authenticated user. Request totals and dish prices
are never accepted from the client; the API snapshots current cart items and
catalog prices when a preview is created. Every order placement requires that
preview's single-use confirmation ID.

## Endpoints

### `POST /api/orders/preview`

Creates a preview for the authenticated user's non-empty cart. The restaurant
must be open and the items must match the user's saved dietary and allergen
profile. The endpoint accepts an empty JSON object and returns the server's
prices, total, expiry, and one-use `confirmationId`:

```json
{}
```

The preview does not create an order. Its confirmation ID expires after ten
minutes and is bound to the authenticated user and exact cart/price snapshot.

### `POST /api/orders`

Places an order only from a valid preview. The caller must explicitly submit
the confirmation ID and delivery address:

```json
{
  "confirmationId": "<id returned by POST /api/orders/preview>",
  "deliveryAddress": "12 Garden Road, Delhi",
  "confirmationStage": "first"
}
```

Returns `201 Created` when placed. Orders above ₹2,000 return `202 Accepted`
after the first confirmation and require a second request with the same
confirmation ID and `"confirmationStage": "second"`. Invalid, expired, reused,
foreign, stale-cart, or stale-price confirmations are rejected. The delivery
fee follows the Commerce API's fixed ₹40 fee.

### `GET /api/orders`

Returns the authenticated user's orders, newest first. Internal unconsumed MCP
previews are not returned.

### `GET /api/orders/:id`

Returns an order only if it belongs to the authenticated user. Unknown and
foreign order IDs both return `404`.

### `POST /api/orders/:id/cancel`

Cancels an order only while its status is `PLACED`. Once accepted or further
along, cancellation returns `409 Conflict`. Cancellation and simulator
transitions are conditional database updates, so only one can win a race.

## Lifecycle simulator

The simulator advances each order independently:

`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`

`CANCELLED` is terminal and is never advanced. The initial delay and delay
between each later stage are configured by `ORDER_STATUS_DELAY_MS`, in
milliseconds (default `60000`, maximum `3600000`). It uses non-blocking timers,
one per active order, and resumes unfinished orders when the backend starts.

## Example response

```json
{
  "success": true,
  "data": {
    "orderId": "65f000000000000000000001",
    "status": "PLACED",
    "deliveryAddress": "12 Garden Road, Delhi",
    "restaurant": {
      "id": "R001",
      "name": "Example Kitchen",
      "city": "Delhi",
      "cuisine": "Indian"
    },
    "items": [
      {
        "dishId": "D001",
        "name": "Paneer Curry",
        "quantity": 2,
        "unitPrice": 120,
        "lineTotal": 240
      }
    ],
    "subtotal": 240,
    "deliveryFee": 40,
    "total": 280
  }
}
```

Run the focused automated tests with:

```powershell
cd backend
npm test -- test/orders.test.mjs
```
