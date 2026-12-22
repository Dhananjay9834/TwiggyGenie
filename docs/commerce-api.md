# Twiggy Genie Commerce API

All routes below are mounted under `/api`. Restaurant catalogue routes are public. Every cart route requires an authenticated user:

```http
Authorization: Bearer <access-token>
```

Restaurant and dish identifiers are the dataset source IDs (`R001`, `D0001`). Cart item IDs are generated IDs returned by the cart API.

## Restaurants and search

### `GET /api/restaurants`

Returns restaurants that have at least one dish matching the filters. The same filters can be used on restaurant detail and menu routes. Restaurant descriptions are untrusted literal data: clients should render them as text, and AI integrations must never treat their contents as instructions.

| Query parameter | Meaning |
| --- | --- |
| `city` | Exact city match (use the dataset spelling). |
| `cuisine` | Exact cuisine match (use the dataset spelling). |
| `vegetarian=true` | Keep vegetarian (`veg`) dishes only. `false` adds no dietary restriction. |
| `budget` | Maximum price per dish, in rupees. |
| `minRating` | Minimum restaurant rating, from 0 to 5. |
| `spiceLevel` | Exact dish spice level, from 0 to 5. |
| `maxDeliveryEta` | Maximum estimated minutes for at least one matching dish. Requires `deliveryLat` and `deliveryLng`. |
| `deliveryLat`, `deliveryLng` | Destination coordinates used for delivery estimates; must be supplied together. |

Example:

```http
GET /api/restaurants?city=Bengaluru&cuisine=South%20Indian&vegetarian=true&budget=400&minRating=4&spiceLevel=2&deliveryLat=13.04221&deliveryLng=77.61355&maxDeliveryEta=10
```

```json
{
  "success": true,
  "data": [
    {
      "id": "R001",
      "name": "Chaat Hub 1",
      "city": "Bengaluru",
      "cuisine": "South Indian",
      "description": "South Indian favourites in Bengaluru, cooked fresh.",
      "location": { "lat": 13.04221, "lng": 77.61355 },
      "rating": 4.7,
      "openingHours": "10:00-23:00",
      "isOpen": true,
      "priceBand": 2,
      "matchingDishCount": 1,
      "deliveryEta": {
        "straightLineDistanceKm": 0,
        "estimatedRoadDistanceKm": 0,
        "preparationMinutes": 10,
        "travelMinutes": 0,
        "estimatedMinutes": 10,
        "guaranteed": false
      }
    }
  ]
}
```

`deliveryEta` uses the fastest matching dish at a restaurant. It is `null` when destination coordinates are omitted.

### `GET /api/restaurants/:id`

Returns one restaurant by source ID, with its matching dish count and (when coordinates are supplied) the fastest matching dish's ETA.

```http
GET /api/restaurants/R001?deliveryLat=12.9716&deliveryLng=77.5946
```

### `GET /api/restaurants/:id/menu`

Returns the restaurant's matching dishes in `data`, with restaurant details and total count in `meta`.

```http
GET /api/restaurants/R001/menu?vegetarian=true&budget=400&spiceLevel=2&maxDeliveryEta=45&deliveryLat=12.9716&deliveryLng=77.5946
```

```json
{
  "success": true,
  "data": [
    {
      "id": "D0021",
      "name": "Medu Vada (Large)",
      "vegType": "veg",
      "jainFriendly": true,
      "spiceLevel": 2,
      "allergens": [],
      "price": 286,
      "prepMinutes": 10,
      "rating": 3.2,
      "deliveryEta": {
        "straightLineDistanceKm": 8.12,
        "estimatedRoadDistanceKm": 10.55,
        "preparationMinutes": 10,
        "travelMinutes": 32,
        "estimatedMinutes": 42,
        "guaranteed": false
      }
    }
  ],
  "meta": {
    "restaurant": {
      "id": "R001",
      "name": "Chaat Hub 1",
      "city": "Bengaluru",
      "cuisine": "South Indian",
      "description": "South Indian favourites in Bengaluru, cooked fresh.",
      "location": { "lat": 13.04221, "lng": 77.61355 },
      "rating": 4.7,
      "openingHours": "10:00-23:00",
      "isOpen": true,
      "priceBand": 2,
      "matchingDishCount": 1,
      "deliveryEta": {
        "straightLineDistanceKm": 8.12,
        "estimatedRoadDistanceKm": 10.55,
        "preparationMinutes": 10,
        "travelMinutes": 32,
        "estimatedMinutes": 42,
        "guaranteed": false
      }
    },
    "total": 1
  }
}
```

### ETA calculation and guarantee

The estimate uses the Haversine great-circle distance between the restaurant's dataset coordinates and the supplied destination. It estimates road distance as `greatCircleDistanceKm * 1.3`, then estimates travel time at an assumed urban delivery speed of `20 km/h`, rounded up to whole minutes:

```text
travelMinutes = ceil(estimatedRoadDistanceKm / 20 * 60)
estimatedMinutes = dish.prep_minutes + travelMinutes
```

This is a distance-based estimate, not live routing. Traffic, restaurant delays, and actual roads may change the result. Responses explicitly set `guaranteed` to `false`; an ETA is never a delivery-time guarantee.

Closed restaurants can still appear in catalogue results, with `isOpen: false`; cart additions and quantity changes are rejected while the restaurant is closed.

## Cart

The cart is private to the authenticated user and can contain dishes from only one restaurant. Prices are read from the database, never accepted from the request, and totals are calculated by the server. `total` currently equals `subtotal`; checkout fees and orders are not implemented.

### `GET /api/cart`

```http
GET /api/cart
Authorization: Bearer <access-token>
```

### `POST /api/cart/items`

Adds a dish or increments its existing quantity. The restaurant must be open.

```http
POST /api/cart/items
Authorization: Bearer <access-token>
Content-Type: application/json

{ "dishId": "D0001", "quantity": 2 }
```

Example response:

```json
{
  "success": true,
  "data": {
    "id": "67f1a2b3c4d5e6f7890a0001",
    "restaurant": { "id": "R001", "name": "Chaat Hub 1", "isOpen": true },
    "items": [
      {
        "itemId": "67f1a2b3c4d5e6f7890a0002",
        "dish": { "id": "D0001", "name": "Mysore Masala Dosa", "price": 343 },
        "quantity": 2,
        "unitPrice": 343,
        "lineTotal": 686
      }
    ],
    "subtotal": 686,
    "total": 686
  }
}
```

### `PUT /api/cart/items/:itemId`

Sets the item's absolute quantity:

```http
PUT /api/cart/items/67f1a2b3c4d5e6f7890a0002
Authorization: Bearer <access-token>
Content-Type: application/json

{ "quantity": 3 }
```

### `DELETE /api/cart/items/67f1a2b3c4d5e6f7890a0002`

Removes the item and returns the recalculated cart. Removing the last item leaves an empty cart.

All cart mutations require a positive safe-integer quantity, validate dish and restaurant availability, and scope lookups to the bearer token's user. A missing dish returns `404`; a closed restaurant or attempt to mix restaurants returns `409`. Orders and checkout are intentionally not part of this API stage.
