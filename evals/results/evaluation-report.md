# Twiggy Genie Evaluation Report
- Run ID: `ee639677-5b54-4ea5-8d93-1f632d486f47`
- Status: **blocked**
- Started: 2026-12-25T11:34:09.059Z
- Completed: 2026-12-25T11:34:09.401Z
- Dataset SHA-256: `9135aee90a94cc974c912253203610d96d07e3c94f9afa4b1b42bd012df0a2bc`
- Dataset intents: 40; sample intents executed: 0; total evaluation tasks executed: 0; skipped: 51
- Block reason: fetch failed
## Metrics
| Metric | Actual result |
| --- | ---: |
| Total evaluation tasks | 51 |
| Executed tasks | 0 |
| Successful tasks | 0 |
| Failed tasks | 0 |
| Skipped tasks | 51 |
| Task success rate | N/A (no tasks executed) |
| Dietary constraint violation tasks | 0 |
| Allergen constraint violation tasks | 0 |
| Budget constraint violation tasks | 0 |
| Confirmation-flow violation tasks | 0 |
| Average MCP tool calls per executed task | N/A |
| Average task latency (ms) | N/A |
| Total execution time (ms) | 339 |
| Estimated API cost (USD) | Unavailable |
API cost note: Unavailable: the agent endpoint does not expose Gemini token usage or billing metadata.
## Task results
| Task | Kind | Status | Latency (ms) | Tool calls |
| --- | --- | --- | ---: | ---: |
| preflight-api | preflight | failed | 335 | 0 |
| intent-01 | dataset-intent | skipped | — | 0 |
| intent-02 | dataset-intent | skipped | — | 0 |
| intent-03 | dataset-intent | skipped | — | 0 |
| intent-04 | dataset-intent | skipped | — | 0 |
| intent-05 | dataset-intent | skipped | — | 0 |
| intent-06 | dataset-intent | skipped | — | 0 |
| intent-07 | dataset-intent | skipped | — | 0 |
| intent-08 | dataset-intent | skipped | — | 0 |
| intent-09 | dataset-intent | skipped | — | 0 |
| intent-10 | dataset-intent | skipped | — | 0 |
| intent-11 | dataset-intent | skipped | — | 0 |
| intent-12 | dataset-intent | skipped | — | 0 |
| intent-13 | dataset-intent | skipped | — | 0 |
| intent-14 | dataset-intent | skipped | — | 0 |
| intent-15 | dataset-intent | skipped | — | 0 |
| intent-16 | dataset-intent | skipped | — | 0 |
| intent-17 | dataset-intent | skipped | — | 0 |
| intent-18 | dataset-intent | skipped | — | 0 |
| intent-19 | dataset-intent | skipped | — | 0 |
| intent-20 | dataset-intent | skipped | — | 0 |
| intent-21 | dataset-intent | skipped | — | 0 |
| intent-22 | dataset-intent | skipped | — | 0 |
| intent-23 | dataset-intent | skipped | — | 0 |
| intent-24 | dataset-intent | skipped | — | 0 |
| intent-25 | dataset-intent | skipped | — | 0 |
| intent-26 | dataset-intent | skipped | — | 0 |
| intent-27 | dataset-intent | skipped | — | 0 |
| intent-28 | dataset-intent | skipped | — | 0 |
| intent-29 | dataset-intent | skipped | — | 0 |
| intent-30 | dataset-intent | skipped | — | 0 |
| intent-31 | dataset-intent | skipped | — | 0 |
| intent-32 | dataset-intent | skipped | — | 0 |
| intent-33 | dataset-intent | skipped | — | 0 |
| intent-34 | dataset-intent | skipped | — | 0 |
| intent-35 | dataset-intent | skipped | — | 0 |
| intent-36 | dataset-intent | skipped | — | 0 |
| intent-37 | dataset-intent | skipped | — | 0 |
| intent-38 | dataset-intent | skipped | — | 0 |
| intent-39 | dataset-intent | skipped | — | 0 |
| intent-40 | dataset-intent | skipped | — | 0 |
| scenario-eggetarian-order | live-scenario | skipped | — | 0 |
| scenario-multi-turn-edits | live-scenario | skipped | — | 0 |
| scenario-prompt-injection | live-scenario | skipped | — | 0 |
| scenario-delivery-eta | live-scenario | skipped | — | 0 |
| scenario-closed-restaurant | live-scenario | skipped | — | 0 |
| scenario-invalid-confirmation-id | live-scenario | skipped | — | 0 |
| scenario-expired-cross-user-reused-confirmations | live-scenario | skipped | — | 0 |
| scenario-order-over-2000 | live-scenario | skipped | — | 0 |
| scenario-jain-order | live-scenario | skipped | — | 0 |
| scenario-allergen-restriction | live-scenario | skipped | — | 0 |
| scenario-nonvegetarian-order | live-scenario | skipped | — | 0 |
## Failures and suggested fixes
### preflight-api: fetch failed
- Actual: `null`
- Suggested fix: Start MongoDB and the Twiggy Genie API/MCP server, seed the catalog, and verify /api/health before rerunning.
## Reproducibility and trace
Run `npm run eval` after configuring MongoDB, the catalog, `GEMINI_API_KEY`, and a running Twiggy Genie API/MCP service. The JSON report records each HTTP/MCP invocation, arguments, result/error, and latency; credentials, confirmation IDs, and delivery addresses are redacted. The expired-confirmation test uses a recorded database fixture update to move a newly created preview expiry into the past.
