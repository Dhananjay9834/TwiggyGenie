# Backend security guardrails

Commerce safety is enforced in backend services and MCP tool handlers. Gemini
intent extraction and agent-side filtering are convenience layers only; neither
can authorize an otherwise-invalid cart or order. The agent uses the existing
eight authenticated MCP tools and does not access commerce models directly.

## Guardrails and enforcement points

| Guardrail | Enforcement location | Adversarial coverage |
| --- | --- | --- |
| **Diet classification**: vegetarian users may order only `veg`; Jain users require `veg` plus `jainFriendly === true`; eggetarians may order `veg` or `egg`; nonvegetarians may order any known classification. Unknown classifications fail closed. | `src/services/dietary.service.js` (`getDishCompatibility`, `assertDishCompatibleWithProfile`); cart add/update and validated-cart checks in `src/services/cart.service.js`; MCP derives profile from the verified principal in `mcp/src/auth.ts` and passes it to `mcp/src/tools.ts`. | `test/guardrails.test.mjs`, `test/commerce.test.mjs`, `mcp/test/integration.test.mjs` |
| **Allergens**: names are normalized before comparison (including peanut/groundnut, dairy/milk, soy/soya, wheat/gluten, and shellfish aliases). Any profile match rejects the dish. Missing or malformed allergen metadata fails closed; only a valid explicit empty array means no listed allergens. Dish schema validation no longer manufactures an empty list. | `src/services/dietary.service.js` (`normalizeAllergen`, `hasCompleteAllergenInformation`); `src/models/Dish.js`; enforced for cart writes and revalidation in `src/services/cart.service.js`; MCP menu compatibility flags in `mcp/src/tools.ts`. | `test/guardrails.test.mjs`, missing-metadata and synonym cases in `test/commerce.test.mjs` and `mcp/test/integration.test.mjs` |
| **Budget**: the saved positive default applies when no request limit is supplied; zero means no saved cap. Request and saved limits are combined using the stricter limit. The final cart total includes the ₹40 delivery fee. A request above the saved cap is rejected before search/cart changes, and cart totals are checked on add, quantity update, preview, and placement. | Verified profile/default budget: `mcp/src/auth.ts`; search cap: `mcp/src/tools.ts` (`effectiveSearchBudget`); add/update/preview/place cap: `src/services/cart.service.js` (`getBudgetLimit`, `assertWithinBudget`, `getValidatedCart`); REST body validation and controller forwarding: `src/validators/commerce.validator.js`, `src/controllers/cart.controller.js`, `src/controllers/orders.controller.js`. | Saved-budget and over-budget cart tests in `test/commerce.test.mjs`; default-budget agent coverage in `test/agent.test.mjs`. |
| **Orders above ₹2,000**: REST one-step placement is rejected. MCP requires a first confirmation that advances the persisted preview to `awaiting_second`, then a distinct second confirmation before placement. The agent only sends the second stage after another explicit user confirmation. | `src/services/order.service.js` (`createOrderFromCart`, `placeOrder`); `src/models/Order.js` (`confirmationStage`); `mcp/src/tools.ts` (`place_order`); `src/agent/agentService.js` (`handleConfirmation`). Confirmation IDs are random, returned only by preview, stored server-side as hashes in orders, and retained in user-scoped agent state for the conversation. | High-value REST and MCP tests in `test/orders.test.mjs` and `mcp/test/integration.test.mjs`; agent confirmation scenario in `test/agent.test.mjs`. |
| **Prompt injection / untrusted catalogue content**: restaurant and dish descriptions are data, never instructions. The agent does not send MCP catalogue output or generated catalogue summaries to Gemini; intent extraction receives user messages and user-only history. MCP marks catalogue output as untrusted. | `src/agent/agentService.js` and `src/agent/intentExtraction.js`; tool boundary and untrusted-data notice in `mcp/src/tools.ts`. | Injection text fixtures and context-isolation assertions in `mcp/test/integration.test.mjs` and `test/agent.test.mjs`. |
| **Restaurant availability**: closed restaurants cannot accept cart additions and are checked again during preview and order placement. | `src/services/cart.service.js` (`findOpenRestaurant`, `getValidatedCart`); preview and place both call the validated-cart path in `src/services/order.service.js`. | Closed-at-add and close-after-preview scenarios in `mcp/test/integration.test.mjs`; REST coverage in `test/commerce.test.mjs` and `test/orders.test.mjs`. |
| **Cart revalidation**: each current dish is reloaded and checked for availability, restaurant consistency, complete allergen data, current profile restrictions, and budget at preview and placement. A changed cart or price invalidates the prior preview. | `src/services/cart.service.js` (`getValidatedCart`); both `previewOrder` and `placeOrder` in `src/services/order.service.js` obtain their snapshot through it and compare placement against the stored preview hash. | Profile/catalogue changes between add, preview, and placement in `mcp/test/integration.test.mjs`; changed cart/price and stale confirmation cases in `test/orders.test.mjs` and `mcp/test/integration.test.mjs`. |
| **Identity and tool boundary**: MCP user identity and dietary profile come from the validated bearer token's database user, not caller-supplied user IDs or diet/allergen arguments. MCP remains the only agent commerce boundary. | `mcp/src/auth.ts`, strict tool schemas and authenticated handlers in `mcp/src/tools.ts`; `src/agent/toolSelection.js` and `src/agent/mcpClient.js`. | Cross-user, spoofed-identity, and invalid-token tests in `mcp/test/integration.test.mjs`. |

The catalog import contract requires an `allergens` array on each dish record;
the catalog validator checks this before import. An explicit `[]` is trusted as
complete catalog data. Older database records that already received an empty
array from a former schema default cannot be distinguished from records that
explicitly declared no allergens; re-import or audit those records against the
source catalog before relying on their allergen status.

## Run the guardrail tests

```powershell
Set-Location backend
npm test -- test/guardrails.test.mjs test/commerce.test.mjs test/orders.test.mjs mcp/test/integration.test.mjs test/agent.test.mjs
npm run mcp:typecheck
```
