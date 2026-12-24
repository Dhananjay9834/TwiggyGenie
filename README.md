# Twiggy Genie

Twiggy Genie is a food-ordering application scaffold with an independently runnable React/Vite frontend and Express/Mongoose backend. The menu API reads the existing catalog under `data/twiggy_genie_v1`. The backend can also import that catalog into MongoDB with stable source IDs.

## Project layout

- `backend/src/config` — validated environment settings and MongoDB connection.
- `backend/src/controllers` — HTTP request handlers.
- `backend/src/models` — Mongoose user, restaurant, and dish schemas.
- `backend/src/routes` — health, menu, authentication, and evaluation endpoints.
- `backend/src/services` — catalog, authentication, password, and token logic.
- `backend/src/middleware` — request validation, authentication, rate limiting, and error handling.
- `backend/src/utils` — shared application errors, async helpers, and JWT signing.
- `backend/src/validators` — Zod schemas for API inputs, authentication, profiles, and catalog data.
- `backend/scripts` — read-only catalog validation utility.
- `frontend/src/components` — reusable ordering interface components.
- `frontend/src/pages` — page-level composition.
- `frontend/src/services` — Axios API client.
- `frontend/src/hooks` — reusable React hooks.
- `frontend/src/context` — application-wide cart state.
- `frontend/src/data` — cuisine-to-image presentation mapping.
- `frontend/src/assets` — frontend visual assets.
- `data/twiggy_genie_v1` — supplied restaurant, dish, and evaluation data.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and MongoDB (local or hosted).

1. Copy the backend environment template:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Generate a JWT secret, then set both `MONGODB_URI` and `JWT_SECRET` in `backend\.env`:

   ```powershell
   node -p "require('node:crypto').randomBytes(48).toString('base64url')"
   ```

   Edit `backend\.env` before starting the API. Do not commit this file.
2. In a terminal, start the API:

   ```powershell
   Set-Location backend
   npm install
   npm run dev
   ```

3. In a second terminal, start the frontend:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

The Vite development server proxies `/api` requests to `http://localhost:5000`. The API health endpoint is `http://localhost:5000/api/health`; the catalog is available at `http://localhost:5000/api/menu`.

Authentication routes are `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and `PUT /api/auth/profile`. Browser sign-in uses a short-lived HttpOnly, SameSite cookie; bearer tokens remain supported for API clients. Protected routes resolve users from the verified JWT subject; profile updates do not accept a client-supplied user ID. `POST /api/eval/token` issues a new user-bound token in development and test. In production it is disabled unless `ENABLE_EVAL_TOKEN=true` is explicitly configured, and remains rate-limited.

Commerce endpoints include public restaurant search/details/menus and authenticated, per-user cart operations. Request/response examples, filters, and the non-guaranteed delivery ETA calculation are documented in [docs/commerce-api.md](./docs/commerce-api.md).

## Checks

Run backend tests and validate the supplied catalog:

```powershell
Set-Location backend
npm test
npm run validate:catalog
```

With `MONGODB_URI` configured in `backend\.env`, import the JSON dataset with:

```powershell
Set-Location backend
npm run seed
```

To import the CSV versions instead, run `npm run seed -- --format csv`. The importer validates records and restaurant references before writing, reports and skips invalid records, upserts by the dataset IDs, and verifies the imported document counts. Restaurant descriptions are stored as literal, untrusted text; they must never be treated as instructions or executed. The supplied data has restaurant opening hours but does not include separate delivery information.

Run frontend lint and production build:

```powershell
Set-Location frontend
npm run lint
npm run build
```

The backend requires MongoDB to start. The health endpoint reports the current database connection state. Authentication tests require MongoDB at `127.0.0.1:27017`; they create and drop a uniquely named test database. Catalog validation does not require MongoDB.

The authenticated Genie AI Agent uses Gemini for intent extraction and the eight authenticated Twiggy MCP commerce tools for ordering. See [backend/docs/agent.md](./backend/docs/agent.md) for setup, conversation behavior, safety gates, and tests.

The React workspace provides signup/sign-in, profile preferences, persistent multi-turn chats, live MCP activity traces, server-backed cart editing, order previews, and order tracking. Chat history and conversation IDs are kept per user in the browser; authentication tokens are kept only in the HttpOnly cookie.

## Run a full ordering demonstration

Set `GEMINI_API_KEY` in `backend\.env` (the optional `GEMINI_MODEL` defaults to
`gemini-2.5-flash`), configure MongoDB as described above, and start the API
and frontend. Seed the catalog with `npm run seed` if it is not already loaded.
Sign up in the frontend, then set a delivery address, Bengaluru city,
vegetarian preference, peanuts as an allergen, and an ₹800 default budget in
Profile.

Send this request in the chat:

> Order one spicy vegetarian dish under ₹500 in Bengaluru. No peanuts.

Genie searches restaurants and menus through MCP, adds a matching dish, reads
the backend cart, and previews the server-calculated total. Expand the tool
trace to inspect actual tool arguments and results. Review the complete preview
and click **Confirm order** (or explicitly reply “confirm order”) to place it.
Then send **Track my order** to retrieve the order status through MCP. The
confirmation ID remains server-side and is never included in the browser trace.
