# Guardian AI architecture

## A question through the system

```mermaid
flowchart TD
  A[Chat or Radar] --> B[Parse intent and exact identity]
  B --> C[CoinGecko listing]
  B --> D[Solana base mint and pool]
  C --> E[USD quote and aligned benchmark]
  D --> F[GeckoTerminal or CoinGecko Worker]
  F --> G[Validate pair, time and swap direction]
  G --> H[Report, open questions and receipts]
  E --> H
  H --> I[Optional next check]
  I --> J[Worker model choice or local rule]
  J --> D
  K[Scheduled collector] --> L[Versioned rules and saved observations]
  L --> A
  L --> M[Existing devnet evidence records]
```

The collector has its own cadence. Chat reads do not create flags, write to the log or trigger trading. The scheduled engine stays Solana-only. Global listings stay in chat.

## Responsibilities

| Code | Contract |
|---|---|
| [app.js](../src/dashboard/site/app.js) | Connects tabs, research turns, saved Radar, historical cases and existing expert flows. Restarts clear identity and comparison history. Snapshot discovery precedes wallet alert reads. |
| [evidence.mjs](../src/dashboard/site/evidence.mjs) | English intent routing, typed selectors, exact matches, bounded reads, eligibility checks, pair continuity and in-memory observations. |
| [identity.mjs](../src/dashboard/site/identity.mjs), [movement.mjs](../src/dashboard/site/movement.mjs), [exit-evidence.mjs](../src/dashboard/site/exit-evidence.mjs) | Shared pure checks for address width, display labels, comparable price windows, swap direction and examples. Worker compatibility modules re-export them. |
| [desk.mjs](../src/dashboard/site/desk.mjs) | Escapes labels, formats quantitative claims, marks missing fields and cache age, links exact sources and renders next actions. |
| [guardian-api.mjs](../worker/guardian-api.mjs), [next-check.mjs](../worker/next-check.mjs) | Optional CoinGecko bridge, existing expert routes and a server-only model tool selector. See [bridge deployment](public-demo-bridge.md). |
| [Collector](data-collector.md) and [scoreboard](scoreboard-sb2.md) | Read, score and log using versioned rules. Research may show a saved check only when the mint and pool match. |
| [Pages](../.github/workflows/pages.yml), [Worker](../.github/workflows/worker.yml) and [Node](../src/server/routes.ts) | Explicit static asset lists. Pages versions imports by commit and scans the artifact. Worker deployment watches the shared evidence code. |

## Decisions for this release

1. **Retain the original engine and experiment history.** The original chat depended on a healthy bridge for many live questions. A read-only browser path uses the same pure analytical functions without putting credentials in static files. No simulation rules, anchored hashes, collector schedules or model weights changed.
2. **Make identity a precondition for analysis.** Search is a candidate generator. A raw address can be a mint or a pool. A named search with duplicate exact symbols offers up to five mints, with a separate selector for global CoinGecko IDs. A list selection by number uses that list's plan. Buttons retain their own selector. Pool choices bind both mints. A mismatched response produces no substitution.
3. **Restrict the AI decision.** On request the browser sends a fixed intent, nullable metrics and availability flags to `/api/next-check`. The Worker rebuilds the payload from allowed fields. The model can choose `risk`, `activity` or `exit`, excluding the last intent. It cannot choose a URL, mint, price, action size or answer text. Invalid outputs, timeout or no credential use a labeled fallback that prioritizes missing checks. The existing `/api/chat` expert path is separate and can send question text. The experimental `?ask=v2` is outside the default demo.
4. **Keep provenance distinct.** A newly read pool can disagree with a discovery list or a saved record. Each retains its time. A cached read cannot count as a new liquidity measurement. Current data failures stay visible. Replays do not establish live context. Source links are dynamic and cannot reproduce a past book exactly.
5. **Keep release paths reversible.** No new persistent service or database. The optional server advertises capabilities at health. Older servers without them leave public reads available. An active bridge's quota brake terminates a read. Returning to the previous Pages artifact and Worker release leaves the data branch intact.

## State, limits and trust

The chat focus expires after 15 minutes and clears on a new thread. The browser holds at most 24 comparison baselines and 36 cached request responses. User-visible messages remain in the current page. Avoid entering secrets. The static path sends search terms, asset identifiers and read parameters to the named public providers. A typed term can contain free text. The user’s browser also requests GitHub snapshots and optional presentation assets. Existing watch and practice features have their own browser state.

Treat API data and token names as untrusted. Names are display-filtered and escaped. Links are built from controlled origins and checked identifiers. The server has a fixed route list, origin policy, rate counters and credential-free error bodies. An origin policy alone is not authentication. Quota accounting without KV is per Worker instance. The built-in secret scan checks recognized patterns and cannot certify every operational configuration.
