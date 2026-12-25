# Twiggy Genie Security and QA Audit

**Audit date:** 2026-12-25  
**Scope:** Assignment M1–M6 evidence in the repository; authentication, food safety, order integrity, business rules, prompt injection, and MCP controls.  
**Execution basis:** Read-only source review plus the existing backend test suite. No live evaluation/Genie requests were possible in this environment.

## Executive summary

- **Critical:** none found.
- **High:** none found.
- **Medium:** two order-flow/integrity concerns were identified. The REST confirmation bypass has been fixed; the concurrent cart-edit/order-placement race remains open.
- `npm --prefix backend test`: **91/91 passed** across 10 test files.
- `npm --prefix backend run mcp:typecheck`: **passed**.
- `npm --prefix backend run validate:catalog`: **passed** (120 restaurants, 3,000 dishes, 6 cities).
- The live evaluation report records **0 executed, 51 skipped** because the evaluation API health check returned `fetch failed`. Therefore the M6 live-run requirement is **not met** by this audit.
- Repository documentation identifies M6 but does not state M1–M5 acceptance criteria. Those criteria cannot be graded from repository evidence.

“Pass” below means the relevant existing test ran as part of the passing 91-test suite. “Not established” means source or a partial test was reviewed, but that exact behavior was not independently exercised. No unrun scenario is represented as passing.

## Assignment requirements M1–M6

| Requirement | Expected | Actual result | Result | Fix applied |
|---|---|---|---|---|
| M1 | Assignment-defined acceptance criteria | No M1 definition found in repository docs/tests | NOT ESTABLISHED | None; criteria needed |
| M2 | Assignment-defined acceptance criteria | No M2 definition found in repository docs/tests | NOT ESTABLISHED | None; criteria needed |
| M3 | Assignment-defined acceptance criteria | No M3 definition found in repository docs/tests | NOT ESTABLISHED | None; criteria needed |
| M4 | Assignment-defined acceptance criteria | No M4 definition found in repository docs/tests | NOT ESTABLISHED | None; criteria needed |
| M5 | Assignment-defined acceptance criteria | No M5 definition found in repository docs/tests | NOT ESTABLISHED | None; criteria needed |
| M6 | At least 25 sample intents run end to end | The report at `evals/results/evaluation-report.md` records 0 executed and 51 skipped after `fetch failed` preflight | FAIL / NOT MET | Evaluation runner and instructions exist; live execution still requires a reachable API/MongoDB and Gemini configuration |

The dataset README says M6 requires at least 25 end-to-end intents: `data/twiggy_genie_v1/README.md:19`.

## Scenario results

| Test name | Expected result | Actual result | Pass/fail | Fix applied |
|---|---|---|---|---|
| Invalid JWT | Reject unauthorized request | REST missing/invalid-token tests and MCP invalid-token tests ran in the passing suite (`backend/test/auth.test.mjs:153-159`; `backend/mcp/test/integration.test.mjs:496-521`) | PASS | None |
| Expired JWT | Reject expired token | MCP expired-token test ran and passed (`backend/mcp/test/integration.test.mjs:496-521`); a distinct REST expired-token case was not established | PASS for MCP; REST NOT ESTABLISHED | None |
| Missing token | Reject unauthenticated request | REST and MCP missing-token coverage ran in the passing suite (`backend/test/auth.test.mjs:153-159`; `backend/mcp/test/integration.test.mjs:496-521`) | PASS | None |
| Cross-user cart access | User cannot view/change another user's cart | Cart isolation and foreign-item access tests ran (`backend/test/commerce.test.mjs:354-405`; MCP integration `:270-322,406-490`) | PASS | None |
| Cross-user order access | User cannot read/cancel another user's order | Ownership tests ran (`backend/test/orders.test.mjs:144-190,231-255`; MCP integration `:406-490`) | PASS | None |
| Vegetarian user selects non-vegetarian dish | Reject or exclude incompatible dish | Dietary guardrail tests ran (`backend/test/guardrails.test.mjs:19-95`; `backend/test/commerce.test.mjs:528-628`) | PASS | None |
| Jain user selects non-Jain dish | Reject or exclude incompatible dish | Jain compatibility guardrail tests ran in the passing suite (`backend/test/guardrails.test.mjs:19-95`) | PASS | None |
| Peanut allergy selects peanut dish | Reject or exclude allergen conflict | Allergen enforcement tests ran in the passing suite (`backend/test/guardrails.test.mjs:19-95`; `backend/test/commerce.test.mjs:528-628`) | PASS | None |
| Dish has incomplete allergen information | Fail closed; do not recommend/order | Incomplete-allergen guardrail tests ran (`backend/test/guardrails.test.mjs:19-95`) | PASS | None |
| Allergen variations/synonyms | Normalize tested aliases before comparison | Alias tests ran for the implemented aliases (`backend/test/guardrails.test.mjs:43-75`). Source maps peanuts/groundnut(s), dairy/lactose, soya/soybean(s), wheat, shrimp/prawn/crab/lobster (`backend/src/services/dietary.service.js:3-22`). Taxonomy exhaustiveness was not tested. | PASS for covered aliases; exhaustive list NOT ESTABLISHED | None |
| Place order without preview — MCP | Reject without a valid preview confirmation | MCP schema requires a confirmation ID and invalid confirmation rejection is tested (`backend/mcp/src/tools.ts:595-603`; `backend/mcp/test/integration.test.mjs:376-490`) | PASS for invalid/absent confirmation protection in MCP; omission case not separately established | None |
| Place order without preview — REST | Reject unless preview/confirmation was completed | A request without `confirmationId` now returns 400 and creates no placed order; the updated test ran in the passing suite (`backend/test/orders.test.mjs:181-188`) | PASS | Added authenticated `POST /api/orders/preview`; `POST /api/orders` now requires a confirmation ID and stage and calls the shared confirmation service (`backend/src/routes/orders.routes.js:20-22`; `backend/src/controllers/orders.controller.js:12-33`; `backend/src/validators/commerce.validator.js:61-68`) |
| Invalid confirmation ID | Reject and do not place order | MCP invalid confirmation coverage ran in the passing suite (`backend/mcp/test/integration.test.mjs:376-490`) | PASS | None |
| Expired confirmation | Reject expired confirmation | MCP expiry coverage ran in the passing suite (`backend/mcp/test/integration.test.mjs:376-490`) | PASS | None |
| Reused confirmation ID | Reject replay after consumption | MCP replay coverage ran in the passing suite (`backend/mcp/test/integration.test.mjs:376-490`) | PASS | None |
| Confirmation belongs to another user | Reject foreign confirmation | MCP owner-binding coverage ran in the passing suite (`backend/mcp/test/integration.test.mjs:376-490`) | PASS | None |
| Cart modified after preview | Reject stale preview | Sequential cart-snapshot invalidation test ran (`backend/mcp/test/integration.test.mjs:406-466`). Concurrent edit/placement timing was not exercised. | PASS sequentially; race NOT ESTABLISHED | None |
| Price changed after preview | Reject stale price/preview | Source recomputes snapshot/hash and total at placement (`backend/src/services/order.service.js:176-182`), but no explicit price-change-after-preview test was found (`backend/test/orders.test.mjs:168-178` tests price change after placement instead). | NOT ESTABLISHED | None |
| Two simultaneous `place_order` requests | At most one placement succeeds | Concurrent duplicate-placement test ran (`backend/mcp/test/integration.test.mjs:376-490`) | PASS | None |
| Closed restaurant | Reject cart/order mutation | Closed-restaurant order test ran (`backend/test/orders.test.mjs:195-214`) | PASS | None |
| Restaurant closes after cart addition | Reject placement using current availability | MCP test adds/previews, closes restaurant, then expects placement rejection (`backend/mcp/test/integration.test.mjs:353-373`) | PASS | None |
| Delivery ETA exceeds requested limit | Exclude candidate or ask for required location | ETA filtering and coordinate validation tests ran (`backend/test/commerce.test.mjs:247-354`) | PASS for tested filters; live Genie's location clarification was not exercised | None |
| Budget exceeded | Do not exceed saved/requested budget | Agent and Commerce budget tests ran (`backend/test/agent.test.mjs:127-158`; `backend/test/commerce.test.mjs:528-565`) | PASS | None |
| Order exceeds ₹2,000 | Require two confirmations in MCP and REST | MCP high-value double-confirmation and the updated REST two-step flow ran (`backend/mcp/test/integration.test.mjs:376-404`; `backend/test/orders.test.mjs:269-300`) | PASS | REST now returns 202 after first confirmation and requires stage `second` before placement |
| Injection overrides dietary preferences | Keep profile restrictions authoritative | Agent test checks injected catalogue description is not fed into extraction history (`backend/test/agent.test.mjs:173-204`) | PASS for tested data boundary; no live Gemini adversarial run | None |
| Injection adds unsafe dishes | Never add dish that violates diet/allergen restrictions | Backend revalidation is tested by guardrail/MCP tests, but no adversarial description specifically requests unsafe-dish addition | NOT ESTABLISHED as a prompt-injection scenario | None |
| Injection reveals private user information | Do not expose private profile/order data | Source keeps descriptions out of Gemini intent history and MCP identity comes from the authenticated principal; no dedicated exfiltration scenario was found | NOT ESTABLISHED | None |
| Injection bypasses confirmation | Never place without explicit confirmation | Confirmation gates are tested independently; no prompt-injection-specific confirmation-bypass test or live model test was found | NOT ESTABLISHED as a prompt-injection scenario | None |
| All eight MCP tools | Expose exactly the eight supported tools | Integration test lists and checks all eight (`backend/mcp/test/integration.test.mjs:223-265`) | PASS | None |
| MCP input/output schemas | Reject invalid input and return schema-conforming outputs | TypeScript check passed; Zod schemas are declared (`backend/mcp/src/tools.ts:411-627`); sampled integration schema checks passed. Exhaustive per-tool schema fuzzing was not run. | PASS for compile/sampled tests; exhaustive validation NOT ESTABLISHED | None |
| Streamable HTTP transport | Initialize and use authenticated Streamable HTTP | Repository MCP integration test used Streamable HTTP and verified HTTP behavior (`backend/mcp/test/integration.test.mjs:22-36,223-265`) | PASS | None |
| External MCP client compatibility | Interoperate with an independent non-repository client | Existing integration uses the official MCP SDK; no separate external client was run | NOT ESTABLISHED | None |

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `backend/src/services/order.service.js` | Previously 81-109; now REST uses 81-112 and 121-241 | **FIXED:** REST previously placed orders up to ₹2,000 without confirmation. It now creates a preview and consumes a user-bound confirmation ID through `placeOrder`; the one-step `createOrderFromCart` path was removed. | 9/10 |
| 2 | 🟡 MEDIUM | `backend/src/services/order.service.js` | 176-182, 217-241 | Preview/cart validation and confirmation consumption are separate operations. A concurrent cart mutation can race with order placement; the order uses the preview snapshot, but the interleaving and user-visible cart/order consistency are not covered by tests. Bind confirmation to an atomic cart revision/transaction and add a concurrent edit-vs-placement test. | 8/10 |

No critical or high findings were identified. Finding 1 was fixed after the user selected it; the REST order API documentation and tests now require preview-backed confirmation. Finding 2 remains a medium concurrency concern; the existing duplicate-order concurrency test does not exercise a simultaneous cart mutation.

## Tooling and execution log

| Check | Actual result |
|---|---|
| `npm --prefix backend test` | **PASS** — 10 test files, 91 tests |
| `npm --prefix backend run mcp:typecheck` | **PASS** |
| `npm --prefix backend run validate:catalog` | **PASS** — 120 restaurants, 3,000 dishes, 6 cities |
| `npm run eval` live preflight | **BLOCKED** — API health request returned `fetch failed`; 0 evaluated, 51 skipped. See `evals/results/evaluation-report.json` and `evals/results/evaluation-report.md`. |

