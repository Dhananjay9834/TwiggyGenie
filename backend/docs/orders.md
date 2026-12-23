# Order management API

All order routes require `Authorization: Bearer <JWT>`. Orders are scoped to
the authenticated user. Request totals and dish prices are never accepted from
the client; the API snapshots current cart items and catalog prices when an
order is created.

## Endpoints

### `POST /api/orders`

Creates an order from the authenticated user's non-empty cart. The restaurant
must be open and the items must match the user's saved dietary and allergen
profile. The request supplies the delivery address to snapshot:

```json
{
  "deliveryAddress": "12 Garden Road, Delhi"
}
```

Returns `201 Created` with item names, quantities and unit/line prices,
`deliveryAddress`, subtotal, delivery fee, total, and initial status `PLACED`.
The delivery fee follows the Commerce API's fixed ₹40 fee.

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
