# Release verification · 14 December 2026

Tested on Linux with Node 24.22.3, npm 11.19.1, Playwright 1.62.1 and Chromium 156.0.8078.79. All times are UTC. See [commands](../README.md#reproduce-the-tests).

## What ran

| Check | Result |
|---|---|
| Before changes, compiled Node tests | 1,570 passed, 0 failed, 3 skipped |
| Clean `npm ci --ignore-scripts --no-fund --no-audit` in an empty directory | 62 packages installed. npm flagged a transitive uuid 8 deprecation. |
| `npm run build` and `npm run typecheck` | Both passed |
| `npm test` including the previously omitted Ask v2 and new ESM tests | **1,597 passed, 0 failed, 3 skipped** across 1,600 tests in 17 suites, 42.5 seconds |
| [Research tests](../tests/evidence-chat.test.mjs) | 22 deterministic tests using controlled clocks and/or fixture transports, including the real Worker router against simulated upstreams |
| [Browser suite](../scripts/browser-check.cjs) | Fixture run and separate live runs passed. Checked 320×568, 390×844, 768×1024 and 1366×845 for layout and composer fit. |
| Pages packaging | Ran the staging and three guard scripts from the workflow in an isolated checkout with a local mirror of the public snapshot files. Exact allowlist, strict JSON/export date and secret/path scans passed. Served the versioned artifact to Chromium. |
| Private static deployment | Sites reported publication success at 10:44:20. The packaged files were tested locally. External authenticated rendering of this private URL was not independently verified. |

The three skips were the launcher's read-only forced dry run, sanitized funded-wallet output and sanitized injected RPC error. Each test reported a CoinGecko Demo rate limit. These are unresolved live checks. The full suite includes local servers, fixture tests and those external probes. A passing result is not proof of paid endpoint access.

## Browser evidence

The fixture run exercises keyboard submission, an invalid mint, a replay, reset, withheld history, HTTP 429 for trades, market outage, cached follow-up and tab navigation. Live runs replace no market or snapshot responses. External font and token image downloads were disabled in the test browser. Screenshots therefore show system font fallback. Layout checks use Chromium viewports, not physical devices.

- **10:35** — Matched Bitcoin at $46,831 to CoinGecko’s USD field. Selected pool `XXYCUusLwWrErdMF9vueCiGDNg6TTND1cwPSjw7ivE5`, matched its returned base mint, citations and $1,276.18 displayed reserve to the raw 1276.17686854527.
- **10:42** — [BONK report](screenshots/bonk.png) used mint `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`. Search, token pools, swaps and metadata all returned HTTP 200. Follow-ups on concentration and [a $500 sale](screenshots/sale.png) retained [the Orca pool](https://www.geckoterminal.com/solana/pools/5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9) without more requests. No sale in the size band was verified.
- **10:43** — Final staged Pages run matched [Bitcoin at $46,903](screenshots/market-phone.png) and selected [a one-minute-old Solana pool](screenshots/pool-phone.png) from [new pools](screenshots/discovery-phone.png). The detail response had a different reserve from the list. The report used the exact pool read, withheld a full-hour move and linked the returned mint and pool. The automated reserve equality assertion applies to reserves ≥ $1. This sub-dollar case was inspected visually.
- **Discovery** — Live GeckoTerminal trending returned 20 rows. The same parser offered five choices. The [saved Radar](screenshots/new-radar.png) filter opened a token sheet with a chat action. The bundled [collector metadata](https://raw.githubusercontent.com/Gorustt/long-tail-rebalancer/guardian-data/snapshot/meta.json) was dated 10:31:45. The separate activity file reported 9,549 pool reads, 376 tokens and 48 anchors over 96 cycles. These are collector counters, not independently verified chain transactions or unique market coverage.

## Corrections after inspection

The initial local render with real collector data and no Worker could not complete the BONK query. Subsequent runs revealed ambiguous global search, rounding of tiny turnover to zero, missing reserves suppressing otherwise valid swap direction, a redundant pool read during a partial outage and an alert request before snapshot selection. Fixes were retested. A final bridge contract check caught absent capability flags. The added integration test exercises the actual health, market and tool routes with fixture providers.

## Deployment boundary

The prior [Pages run](https://github.com/Gorustt/long-tail-rebalancer/actions/runs/49207665496) succeeded for the production line at `c1ad50c`. The previous [Worker workflow](https://github.com/Gorustt/long-tail-rebalancer/actions/runs/48184381433) has a successful status but can skip deployment when secrets are absent. The Cloud network denied the public Pages host, so the production DOM, current Worker and account entitlements remain unverified. The release branch was not merged.

To smoke-test the released public origin once it serves this revision, run

```sh
npm run test:browser -- --live --url=https://gorustt.github.io/long-tail-rebalancer/
npm run test:browser -- --live --bonk --only --url=https://gorustt.github.io/long-tail-rebalancer/
```

With a configured bridge, check its health, inspect the source timestamps and confirm a successful **AI selected** result. A labeled local selection proves fallback only. Recheck the public URL signed out before submitting.
