# Twiggy Genie

Twiggy Genie is a food-ordering application prototype with a React web
interface, an Express/MongoDB Commerce API, an authenticated MCP server, and a
Gemini-powered natural-language ordering agent. Its bundled catalogue contains
restaurants, dishes, and sample user intents for local evaluation.

> **Project status:** Local development and automated backend tests are
> available. No deployed environment is included. The latest live evaluation
> attempt was blocked before any evaluation task ran; see
> [Actual evaluation results](#actual-evaluation-results).

## Problem statement

Food-ordering requests often combine several constraints: cuisine, diet,
allergies, price, delivery time, cart edits, and explicit consent before
checkout. Twiggy Genie provides a prototype flow for interpreting such requests
and applying those constraints through server-validated Commerce and MCP
operations rather than trusting model-selected prices or user identities.

## Main features

- Restaurant search, restaurant menus, and a seeded sample catalogue.
- Profile-based vegetarian, eggetarian, Jain, allergen, and budget checks.
- Per-user carts and server-calculated prices.
- Natural-language requests and multi-turn edits through the Genie agent.
- Authenticated MCP tools for search, menu, cart, preview, placement, tracking,
  and cancellation.
- Preview-backed order placement; orders above ₹2,000 require a second
  confirmation.
- Estimated delivery times from catalogue coordinates and dish preparation
  times. Estimates are not guarantees.
- A Node-based live evaluation runner that reads the 40 supplied intents and
  emits JSON and Markdown reports with tool traces.

## Technology stack

| Area | Technologies |
|---|---|
| Web client | React 19, Vite 8, Axios |
| API | Node.js, Express 5, Mongoose 9 |
| Database | MongoDB |
| Agent | Google GenAI SDK / Gemini |
| Tool protocol | TypeScript, MCP SDK, Streamable HTTP, Zod |
| Authentication | HS256 JWT, HttpOnly cookie, bcrypt |
| Tests | Vitest |

## System architecture

```mermaid
flowchart LR
  User["User"]
  UI["React UI"]
  Vite["Vite dev server"]
  API["Express API<br/>/api"]
  Agent["Genie agent"]
  Gemini["Gemini intent extraction"]
  MCPClient["MCP client"]
  MCP["Authenticated MCP<br/>Streamable HTTP /mcp"]
  Commerce["Commerce services"]
  DB[("MongoDB")]

  User --> UI
  UI --> Vite
  Vite -->|"/api proxy"| API
  API --> Agent
  Agent --> Gemini
  Agent --> MCPClient
  MCPClient --> MCP
  API --> Commerce
  MCP --> Commerce
  Commerce --> DB
```

In the combined backend, the API and MCP endpoint share the backend process.
See [ARCHITECTURE.md](./ARCHITECTURE.md) for request flows, authentication,
confirmation lifecycle, and component responsibilities.

## Project structure

```text
backend/
  mcp/                 TypeScript MCP server and integration tests
  scripts/             Catalogue import and validation
  src/
    agent/             Genie routes, intent extraction, tool orchestration
    config/            Environment and MongoDB configuration
    controllers/       HTTP controllers
    middleware/        Authentication, validation, errors
    models/            Mongoose models
    routes/             REST routes
    services/           Commerce, dietary, cart, and order logic
  test/                Backend and API tests
data/twiggy_genie_v1/  Restaurant, dish, and 40-intent JSON/CSV files
docs/                  Commerce and security audit documentation
evals/
  run.mjs              Live evaluation runner
  results/             Latest generated evaluation reports
frontend/
  src/                 React app, pages, components, state, API client
```

## Prerequisites

- Node.js **20.19+** or **22.12+** (newer compatible releases also work).
- npm.
- MongoDB reachable by the backend (local or hosted).
- A Gemini API key to use the natural-language agent.
- Optional: an MCP Inspector installation to connect interactively to `/mcp`.

## Installation

Clone the repository and install backend and frontend dependencies in their
own packages:

```powershell
Set-Location backend
npm install

Set-Location ..\frontend
npm install
```

The sample dataset is already included under `data/twiggy_genie_v1`; no
additional dataset download is needed for the checked-in catalogue.

## Environment variables

Copy the example file and generate a local JWT secret:

```powershell
Copy-Item backend\.env.example backend\.env
node -p "require('node:crypto').randomBytes(48).toString('base64url')"
```

Edit `backend\.env`. Do not commit the real file or its secrets.

| Variable | Example/default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | Runtime environment |
| `PORT` | `5000` | Combined API/MCP HTTP port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/twiggy_genie` | MongoDB connection |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed browser origin(s), comma-separated |
| `JWT_SECRET` | Generate a private random value (32+ characters) | HS256 signing/verifying secret |
| `JWT_EXPIRES_IN` | `1h` | JWT lifetime (`s`, `m`, `h`, or `d`) |
| `BCRYPT_ROUNDS` | `12` | Password hash cost (10–14) |
| `ORDER_STATUS_DELAY_MS` | `60000` | Order simulator transition delay |
| `ENABLE_EVAL_TOKEN` | `false` | Enables the eval-token endpoint in production |
| `GEMINI_API_KEY` | — | Required for agent intent extraction |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Optional Gemini model override |
| `TWIGGY_MCP_URL` | `http://127.0.0.1:5000/mcp` | Optional agent MCP URL override |
| `MCP_HOST` | `127.0.0.1` | Standalone MCP bind host |
| `MCP_PORT` | `5001` | Standalone MCP port |
| `MCP_ALLOWED_HOSTS` | — | Required allowlist for non-loopback standalone MCP bind |
| `MCP_ALLOWED_ORIGINS` | — | Optional standalone MCP browser-origin allowlist |

The backend validates its core settings at startup. `GEMINI_API_KEY` is
required by the agent when a chat request is made.

## MongoDB configuration

Start MongoDB locally or provide a reachable hosted MongoDB URI in
`MONGODB_URI`. The default example database is `twiggy_genie` on
`127.0.0.1:27017`. The backend connects to MongoDB at startup; its health
endpoint is:

```text
GET http://localhost:5000/api/health
```

The health response includes the current database connection state.

## Dataset validation and import

The repository includes:

- `data/twiggy_genie_v1/restaurants.json` and `.csv`
- `data/twiggy_genie_v1/dishes.json` and `.csv`
- `data/twiggy_genie_v1/intents.json` (40 sample intents)

Validate the local files, then import them into the configured MongoDB:

```powershell
Set-Location backend
npm run validate:catalog
npm run seed
```

To import the CSV versions instead:

```powershell
npm run seed -- --format csv
```

The importer validates records and restaurant references, upserts using the
stable dataset IDs, and reports imported counts. Preserve source IDs such as
`R001` and `D0001`; tests and MCP examples use them. Restaurant descriptions
are untrusted data.

## Start the backend

With MongoDB configured and the catalogue seeded:

```powershell
Set-Location backend
npm run dev
```

The combined server starts the REST API and MCP endpoint on port `5000` by
default. `npm start` starts the non-watch backend process. Check
`http://localhost:5000/api/health` before using the client.

## Start the frontend

In a second terminal:

```powershell
Set-Location frontend
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`). The Vite
development server proxies `/api` requests to `http://localhost:5000`.

Optional frontend checks:

```powershell
Set-Location frontend
npm run lint
npm run build
```

## Gemini API configuration

Set `GEMINI_API_KEY` in `backend\.env` and restart the backend. The default
model is `gemini-2.5-flash`; override it with `GEMINI_MODEL` if needed. The
agent extracts structured intent with Gemini, then performs Commerce actions
through authenticated MCP tools.

Without a configured key, agent chat is unavailable; REST catalogue/cart/order
routes do not require Gemini.

## Authentication

Browser sign-up and login use:

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PUT /api/auth/profile`

Signup/login set the `twiggy_access` HttpOnly, SameSite cookie. API and MCP
clients may use `Authorization: Bearer <JWT>`. Protected operations derive the
user from the verified token rather than accepting a caller-supplied user ID.

### Generate a test token

`POST /api/eval/token` creates a user-bound test identity and returns a JWT.
It is available outside production; in production it returns 404 unless
`ENABLE_EVAL_TOKEN=true`. It is rate-limited to 10 requests per 15 minutes.

PowerShell example:

```powershell
$body = @{
  diet = "veg"
  allergens = @("peanut")
  city = "Bengaluru"
  budget = 800
} | ConvertTo-Json

$testToken = Invoke-RestMethod `
  -Uri "http://localhost:5000/api/eval/token" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body

$token = $testToken.token
```

Example response shape (the token is a secret and must not be logged):

```json
{
  "token": "<JWT>"
}
```

The generated test profile initially has an empty address. Set an address
before placing orders:

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:5000/api/auth/profile" `
  -Method Put `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" `
  -Body '{"address":"12 Garden Road, Bengaluru"}'
```

## Example JSON request and response

Chat request:

```http
POST /api/agent/chat
Authorization: Bearer <JWT>
Content-Type: application/json
```

```json
{
  "conversationId": "optional-existing-conversation-id",
  "message": "Order something spicy under 300 rupees. No peanuts. I am vegetarian."
}
```

Illustrative response shape; values below are placeholders, not captured
evaluation output:

```json
{
  "success": true,
  "data": {
    "conversationId": "<conversation-id>",
    "message": "Please review the preview and confirm before I place the order.",
    "preview": {
      "restaurant": { "id": "<restaurant-id>", "name": "<restaurant-name>" },
      "items": [],
      "subtotal": 0,
      "deliveryFee": 40,
      "total": 40
    },
    "toolTrace": [
      {
        "name": "search_restaurants",
        "status": "success",
        "durationMs": 0,
        "arguments": {},
        "result": {}
      }
    ]
  }
}
```

The agent response omits the raw preview confirmation ID. The trace is
sanitized. For direct REST order placement, use the confirmation workflow below.

## MCP endpoint

When started with `npm run dev` from `backend`, the combined API/MCP server
exposes:

```text
http://localhost:5000/mcp
```

For standalone MCP, use `npm run mcp` from `backend`; it defaults to
`http://127.0.0.1:5001/mcp`. Set `TWIGGY_MCP_URL` if the agent should connect to
a non-default MCP URL.

## Connect with MCP Inspector

1. Start MongoDB, seed the catalogue, and start the backend.
2. Obtain a JWT using the test-token instructions above or log in with an
   existing account.
3. Start MCP Inspector (for example, `npx @modelcontextprotocol/inspector` if
   it is not already installed).
4. Configure the connection:
   - **Transport:** Streamable HTTP
   - **URL:** `http://localhost:5000/mcp` (combined server)
   - **Authentication:** Bearer token
   - **Token:** the raw JWT, without the `Bearer ` prefix
5. Connect and list the available tools. The MCP request must include:

```http
Authorization: Bearer <JWT>
```

The token's user profile is loaded server-side and used by the tools.

## MCP tools

| Tool | Purpose |
|---|---|
| `search_restaurants` | Find matching restaurants using city, cuisine, diet, budget, rating, spice, and optional ETA filters |
| `get_menu` | Return restaurant menu items with compatibility and allergen information |
| `add_to_cart` | Add an item, set its quantity, or remove it |
| `view_cart` | Read the authenticated user's cart and server-calculated totals |
| `preview_order` | Snapshot the cart and return a one-use confirmation ID |
| `place_order` | Revalidate and place an order using its confirmation ID |
| `track_order` | Read an order belonging to the authenticated user |
| `cancel_order` | Cancel an order while it is still `PLACED` |

All tools use validated schemas. User identity is taken from the bearer token,
not tool arguments. See [backend/mcp/README.md](./backend/mcp/README.md) for
transport, authentication, and input examples.

## Natural-language ordering workflow

1. Create an account and set a delivery address, city, dietary profile,
   allergens, and optional default budget.
2. In the frontend chat, ask for a dish using natural language. For example:

   > Order one spicy vegetarian dish under ₹500 in Bengaluru. No peanuts.

3. Genie extracts the request, searches restaurants and menus through MCP,
   filters candidates, updates the server-side cart, and returns a preview.
4. Review the dish, restaurant, quantities, fees, and total.
5. Confirm in the same conversation (for example, `confirm order`). Genie
   places the order only after its server-side confirmation checks pass.
6. Ask Genie to track the resulting order.

An ETA request needs both delivery coordinates; the current profile stores a
postal address but not latitude/longitude, so the agent asks rather than
guessing coordinates.

## Order confirmation security

- `POST /api/orders/preview` previews the authenticated user's current cart.
- `POST /api/orders` requires the preview's confirmation ID, delivery address,
  and confirmation stage. A placement without an ID is rejected.
- MCP `preview_order` and `place_order` use the same order service.
- A confirmation is single-use, expires after 10 minutes, belongs to one user,
  and is tied to the cart/price snapshot. Placement revalidates current cart,
  prices, restaurant availability, and dietary/allergen constraints.
- Orders above ₹2,000 require two confirmations. The REST endpoint returns
  `202 Accepted` after the first stage; a second request with stage `second`
  is required to place the order.
- In the Genie conversation flow, the raw confirmation ID remains in
  server-side state and is not included in the browser-facing preview.

See [backend/docs/orders.md](./backend/docs/orders.md) for REST request shapes
and status codes.

## Guardrails and security

- JWTs are verified before protected routes/tools load a user.
- Cart and order queries are scoped to that user.
- Saved diet and allergens are applied server-side; incomplete allergen data
  fails closed and supported allergen names are normalized.
- Catalog prices and totals are server-calculated; client-provided prices are
  not accepted for cart/order computation.
- Closed restaurants cannot accept cart/order operations. Delivery ETA uses
  catalogue coordinates and is explicitly an estimate, not a guarantee.
- Restaurant descriptions are untrusted data, not model instructions.
- Order previews are revalidated at placement; stale/expired/foreign/replayed
  confirmation IDs are rejected.
- MCP tools and REST request bodies use Zod/request validation. Tool traces
  redact sensitive values such as tokens, addresses, and confirmation IDs.

## Evaluation instructions

Start MongoDB, seed the catalogue, configure `GEMINI_API_KEY`, and start the
backend as described above. Then run from the repository root:

```powershell
npm run eval
```

The runner selects all 40 supplied intents and defines 11 additional live
scenarios. It calls the authenticated Genie API, observes actual MCP traces
and Commerce results, and writes:

- `evals/results/evaluation-report.json`
- `evals/results/evaluation-report.md`

It also prints a terminal summary. Set `TWIGGY_EVAL_BASE_URL` to target a
different running API and `TWIGGY_EVAL_TIMEOUT_MS` to override the per-request
timeout. A failed preflight records cases as skipped, not as passing. Estimated
API cost is reported as unavailable until actual provider usage/billing
metadata is exposed; the runner does not fabricate a value.

## Actual evaluation results

The latest recorded `npm run eval` attempt was **blocked at preflight**:

| Metric | Recorded result |
|---|---:|
| Configured evaluation tasks | 51 (40 intents + 11 scenarios) |
| Executed | 0 |
| Successful / failed evaluation tasks | 0 / 0 |
| Skipped | 51 |
| Task success rate | Not available (no task executed) |
| Preflight | Failed: `fetch failed` for the local API health request |
| Estimated API cost | Unavailable |

This is not a successful evaluation run and does not establish M6 completion.
The detailed records are in the [JSON report](./evals/results/evaluation-report.json)
and [Markdown report](./evals/results/evaluation-report.md).

Separate backend verification performed in this workspace:

- `npm --prefix backend test`: 91 tests passed.
- `npm --prefix backend run mcp:typecheck`: passed.
- `npm --prefix backend run validate:catalog`: passed (120 restaurants,
  3,000 dishes, 6 cities).

## Production deployment

Production deployment has not completed: Azure resources require an Azure
subscription, and MongoDB Atlas, public URLs, and MCP Inspector tests must be
performed against a live deployment. Do not treat a successful local build as
deployment verification.

### 1. Configure MongoDB Atlas

1. Create an Atlas project and database cluster.
2. Create a database user with the minimum required read/write role for the
   application database.
3. Add only the deployment platform's outbound IP addresses to the Atlas
   network access allowlist. If the platform cannot provide a stable IP, use
   its documented private connectivity or temporarily controlled network
   approach; do not use unrestricted `0.0.0.0/0` access.
4. Obtain the Atlas connection string and set it as `MONGODB_URI`.
5. Seed the catalogue once after the backend is deployed:

```powershell
Set-Location backend
npm run validate:catalog
npm run seed
```

Never place the Atlas URI or password in source, screenshots, logs, or README
examples.

### 2. Configure secrets

Store values in the platform's secret configuration surface or Azure Key Vault.
Do not commit a `.env` file.

| Variable | Production requirement |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Platform-provided port; the container listens on `8080` |
| `MONGODB_URI` | Atlas connection string with least-privilege database user |
| `CLIENT_ORIGIN` | Public frontend HTTPS origin, comma-separated if multiple |
| `COOKIE_SAME_SITE` | `lax` for same-site origins; `none` for cross-site HTTPS origins |
| `JWT_SECRET` | Random secret of at least 32 characters; keep it unchanged across restarts |
| `JWT_EXPIRES_IN` | Positive lifetime such as `1h` |
| `GEMINI_API_KEY` | Gemini key stored only in backend secrets |
| `GEMINI_MODEL` | Optional model override |
| `TWIGGY_MCP_URL` | Public or internal combined MCP URL, normally `https://<backend>/mcp` |
| `MCP_ALLOWED_HOSTS` | Backend public hostname, without scheme |
| `MCP_ALLOWED_ORIGINS` | Frontend public HTTPS origin, comma-separated if needed |
| `ORDER_STATUS_DELAY_MS` | Positive status transition delay |

Generate a JWT secret locally without printing or committing it:

```powershell
node -p "require('node:crypto').randomBytes(48).toString('base64url')"
```

Set `ENABLE_EVAL_TOKEN=false` for normal production traffic. Gemini and all
database credentials remain server-side.

### 3. Deploy the backend

The repository includes a Linux container definition at [Dockerfile](./Dockerfile).
Build it from the repository root.

```powershell
docker build -t twiggy-genie-backend .
```

Run it only for a local container test, supplying secrets through the runtime:

```powershell
docker run --rm -p 8080:8080 `
  -e NODE_ENV=production `
  -e PORT=8080 `
  -e MONGODB_URI="<Atlas URI>" `
  -e CLIENT_ORIGIN="https://<frontend-host>" `
  -e COOKIE_SAME_SITE=lax `
  -e JWT_SECRET="<generated secret>" `
  -e GEMINI_API_KEY="<Gemini key>" `
  -e MCP_ALLOWED_HOSTS="<backend-host>" `
  -e MCP_ALLOWED_ORIGINS="https://<frontend-host>" `
  twiggy-genie-backend
```

For Azure App Service code/container deployment, configure one instance
initially. The conversation and pending-confirmation state is process-local,
and order-status timers resume from MongoDB only in the active process.
Horizontal scaling or restart durability requires shared state before scaling
out.

Health endpoints:

```text
GET /api/health/live  -> process liveness
GET /api/health       -> database readiness; production returns 503 when MongoDB is unavailable
GET /mcp              -> MCP discovery/transport endpoint (GET is not a tool stream)
```

Configure the platform readiness probe on `/api/health`, liveness probe on
`/api/health/live`, HTTPS-only ingress, and automatic restart on failed health.
The backend must be the only origin allowed to expose the MCP endpoint publicly.

### 4. Deploy the frontend

Set `VITE_API_BASE_URL=https://<backend-host>/api` before building:

```powershell
Set-Location frontend
npm ci
npm run build
```

Publish `frontend/dist` to Azure Static Web Apps or equivalent static hosting.
The checked-in `staticwebapp.config.json` supplies SPA navigation fallback and
basic security headers.

After deployment, set `CLIENT_ORIGIN`, `MCP_ALLOWED_HOSTS`, and
`MCP_ALLOWED_ORIGINS` to the exact HTTPS origins. Do not use wildcard CORS.
For cross-site frontend/backend origins, use `COOKIE_SAME_SITE=none`; both
domains must be HTTPS.

### 5. Verify the deployed service

Replace placeholders without saving secrets in shell history or files:

```powershell
Invoke-RestMethod "https://<backend-host>/api/health/live"
Invoke-RestMethod "https://<backend-host>/api/health"
Invoke-RestMethod "https://<frontend-host>/"
```

Required checks:

- Frontend loads and calls the deployed backend.
- Signup, login, profile update, and logout work.
- Menu, cart, and order preview work.
- An order placed in the frontend advances from `PLACED` to `ACCEPTED`,
  `PREPARING`, `OUT_FOR_DELIVERY`, and `DELIVERED` on the configured
  `ORDER_STATUS_DELAY_MS`.
- Gemini chat works only if `GEMINI_API_KEY` is configured.
- 500/503 responses appear with the generic client message and structured server
  logs; logs must not print bearer tokens or secrets.

### 6. Verify MCP with MCP Inspector

1. Obtain a real account JWT from the deployed login endpoint, or temporarily
   set `ENABLE_EVAL_TOKEN=true` only for controlled verification.
2. Start MCP Inspector.
3. Set transport to **Streamable HTTP**.
4. Set URL to `https://<backend-host>/mcp`.
5. Set authentication to **Bearer** and enter only the raw JWT.
6. Connect, list tools, then call `view_cart` or `search_restaurants`.

Verification must confirm:

- Missing bearer token returns an authentication error.
- Invalid or expired bearer token returns an authentication error.
- A valid bearer token lists tools and resolves the correct server-side user.
- Tool calls cannot spoof another user.
- The public HTTPS endpoint works in addition to the local combined process.

Do not paste JWTs into repository files or deployment documentation.

Deployment is complete only after the public frontend, backend health/readiness,
database, order simulator, Gemini chat, and authenticated MCP endpoint have
all been tested live.

## Screenshots and demo GIFs

No product screenshots or demo GIFs are currently included in this repository.
Add them here when a verified capture is available.

## Limitations and future improvements

- A live Genie evaluation requires a running API/MCP service, MongoDB, seeded
  catalogue, and Gemini API key. The latest attempt could not reach the API.
- M1–M5 acceptance criteria were not present in the repository documentation;
  M6 specifies at least 25 end-to-end intents.
- ETA is a catalogue-based estimate, not live routing or a delivery guarantee.
- User profiles do not store delivery coordinates; ETA-constrained chat requests
  require coordinates to be provided.
- Conversation and pending-confirmation state is process-local and expires
  after two hours of inactivity; multi-instance deployments need shared state.
- Gemini usage/billing metadata is not exposed by the agent API, so evaluation
  cost is not estimated.
- Existing tests cover the in-repository MCP SDK path. Independent external
  MCP-client interoperability has not been verified.
- A concurrent cart-edit/order-placement race remains an area for hardening;
  see [docs/security-audit-report.md](./docs/security-audit-report.md).

Potential follow-ups include shared conversation storage, live route-based ETA,
provider usage instrumentation, broader external MCP interoperability checks,
and concurrent cart mutation/placement tests.
