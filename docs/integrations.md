# Market and chain integrations

## CoinGecko and GeckoTerminal

The browser uses `https://api.coingecko.com/api/v3` for global listings. For Solana it uses `https://api.geckoterminal.com/api/v2`, or the optional Worker’s `/api/cg/onchain` prefix when configured and advertising timestamp support. Below, `S` means `/networks/solana`. These are observed results on 14 December 2026. Endpoint documentation does not establish account entitlement.

| Read | Why Guardian calls it | Verification |
|---|---|---|
| [`/search`](https://docs.coingecko.com/reference/search-data) | Match full names before symbol or ID matches. Ambiguous exact symbols require a selection. A direct `cg:ID` bypasses search. | Public live Bitcoin and duplicate fixtures |
| [`/simple/price`](https://docs.coingecko.com/reference/simple-price) | Batch asset and BTC benchmark, using ETH for Bitcoin. Read USD, market cap, 24h volume, change and provider timestamps. | Public live, checked against the browser result |
| [`/search/pools`](https://docs.coingecko.com/reference/search-pools) | Search with `network=solana` and included base and quote. Compare the full provider label before shortening it for display. | Public live BONK and mismatch fixtures |
| [`S/tokens/{mint}/pools`](https://docs.coingecko.com/reference/top-pools-contract-address) | Choose the largest reported reserve among returned verified base-side pools. Use only the same quote for peer comparisons. | Public live BONK |
| `S/pools/{pool}` | Verify the specific pool record, relationship IDs, price, reserves, age and windows. | Public live newly created pools |
| [`S/pools/{pool}/trades`](https://docs.coingecko.com/reference/pool-trades-contract-address) | Derive swap direction, initiating-address concentration and size examples. | Public live BONK and new pools, 429 fixture |
| [`S/tokens/{mint}/info`](https://docs.coingecko.com/reference/token-info-contract-address) | Optional holders, developer percentage and mint/freeze status. Missing or unrecognized fields are unknown. | Public live HTTP 200, field coverage varies. Positive, zero, missing and wrong-mint fixtures |
| [`S/new_pools`](https://docs.coingecko.com/reference/latest-pools-network) and [`S/trending_pools`](https://docs.coingecko.com/reference/trending-pools-network) | First page, up to 20 checked and five presented. New pools must be 0–24 hours old. Trending preserves provider order. | Both public reads successful. New pairs exercised in Chromium |

Initial public reads need no key here. Other origins, usage levels and account tiers can return different results. No account credential was present for a live Pro, Demo-key, Gemini or Cloudflare Worker test. Treat heavy reads, wallet endpoints, top traders, holder history, ranged trades, OHLCV, megafilter and the existing practice quote as conditional. The original [API audit](api-audit.md) and [engine guide](../ENGINE.md) record earlier work. No new market provider was added.

### Budget and freshness

- Browser cache lifetimes are 60 seconds for markets, pools and swaps, 180 seconds for token metadata and 300 seconds for listing search. Concurrent identical reads share one request. Pair-bound follow-ups can reuse the selected row for 60 seconds. Cached Worker responses retain their original read time.
- The browser caps each origin at 20 reads per minute per tab. Requests time out after 6.5 seconds. A 429 honors numeric `Retry-After` from 1 to 3,600 seconds or defaults to 60. Unreadable responses pause that origin for 12 seconds. There is no automatic retry loop or provider switch on a quota brake.
- The [Worker](public-demo-bridge.md) maintains separate per-IP, usage and chat limits. Pro quota brakes depend on the usage endpoint. A successful health response cannot prove remaining capacity.
- Global 24h comparisons require both timestamps less than 15 minutes old, no more than a minute in the future and within 120 seconds of each other. A difference in percentage points measures relative performance. News, social narratives and market causality are outside this data.
- A source link opens a changing market. Pool timestamps indicate retrieval. The reports identify observation times where supplied. Saved Radar, historical replays and newly read data have independent clocks.

## Solana

A 32-byte base58 value is a syntactically valid address. Its role still needs provider evidence. A search can identify a pool or mint. If a raw address does not appear in search, an exact pool lookup precedes a mint lookup on 404. Explicit `pool ADDRESS` and `mint ADDRESS` requests constrain the route. Duplicate pool records are removed. A pool report requires two distinct valid mints and a matching Solana pool ID and address. The chat uses the base asset for price orientation. A mint available only on the quote side may have no result. Search is bounded and cannot certify authenticity.

| Question | Evidence rule | Limit |
|---|---|---|
| Is the move shared? | Compare up to three positive-reserve pools for the exact base and quote. Require the requested 1h or 24h plus five minutes of history and positive volume for price change. | The safety margin avoids treating short history as a full window. A selected pool may have no peers. |
| What changed? | Compare fresh reads 60 seconds to 15 minutes apart for identical pool and mints. Use relative percent change only for a positive baseline. | USD reserve can move with valuation. There is no LP withdrawal inference. |
| Who traded? | Check up to 300 rows within 24h for usable signature, time, amount and direction by from/to mint. Remove duplicate row IDs and anomalous legs. Report the requested window separately. | Observed legs can include routing. The sample can span less than the displayed window. |
| Is flow concentrated? | For single-leg signatures with a usable initiating address, divide the largest address’s sampled USD value by total sampled value in that subset. Exclude repeated signatures and signatures with rejected legs. | Addresses can be routers. This cannot count people or prove manipulation. |
| Did a sale near my size occur? | Find recent verified single-leg sells within ±25% of one USD amount and link matching signatures to Solana Explorer. | The band is a disclosed search tolerance. No fill, slippage, predicted return or capacity estimate. |
| Who has control? | Bind metadata to the exact mint and expose supplied top-ten share, developer share and authority flags. | Custody, LP ownership, clusters and current onchain authority state are not independently established through RPC. |

### Automated engine

The original [discovery](radar-discovery.md), [flag and outcome logs](flags-and-outcomes.md), [scoreboard](scoreboard-sb2.md) and [proof of decision](proof-of-decision.md) remain in place. Presets and confidence gates come from saved engine outputs. No new risk score was fitted. The [p4 audit](radar-p4.md) documents historical selection bias and an ordering problem with new-pair flags. The new chat list reads actual new pools independently of that ranking. The Radar tab’s New pairs filter uses the age at the saved observation, with youngest first. Neither changes the locked log or promotes a shadow strategy.

Existing collector code can anchor hashes on Solana devnet. A confirmation establishes a commitment to a record, not its profitability or correctness. This release used public snapshots and did not send a transaction, verify every devnet memo or introduce any trading execution.
