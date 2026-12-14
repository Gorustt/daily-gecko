# Guardian AI

**Investigate a Solana token in one conversation.** Choose the exact mint, test the story against swaps in a specific pool, then ask what a sale near your size looked like. Every result distinguishes reported figures, derived comparisons and questions the data cannot answer.

[Run the demo](#run-the-demo) · [Verification](docs/verification.md) · [Architecture](docs/architecture.md) · [CoinGecko and Solana](docs/integrations.md) · [Submission and 2m35s script](docs/hackathon.md)

![Guardian AI chat, December 2026](docs/screenshots/chat-desktop.png)

## Try a research thread

1. Type **Check BONK**. If there are several matches, inspect the listing and full mint before choosing. For the example below the mint was `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`.
2. Ask **Is the volume organic?** Inspect the largest initiating address’s share of sampled swap value. Routing and multiple addresses per person limit what this can establish.
3. Ask **What about $500?** Check single-leg sales within 25% of that amount in the same pool. An empty sample cannot rule out a sale. A past sale cannot guarantee a fill.
4. Open **Sources & full addresses**. Compare the pool, base mint, quote mint and read times. After a minute, ask **What changed?** for a second observation.
5. Use **New chat** and **New pairs**. A pool that just launched cannot supply a full one-hour move. Try **Check Bitcoin** or `cg:ethereum` for the global market view.

![A real BONK follow-up that found no comparable sale](docs/screenshots/sale.png)

On 14 December 2026 at 10:42 UTC, the selected Orca pool reported roughly $180,400 in liquidity. Guardian verified 300 rows in the bounded sample and found no qualifying single-leg sale near $500. This is a dated example. Results vary by pool and time.

## Run the demo

Use Node.js 20 or newer. The static research path needs only Node and network access. From the checkout containing this README, run

```sh
npm run demo
```

Open <http://127.0.0.1:3100/>. Change the port with `PORT=3200 npm run demo`. No account, model key, wallet or blockchain transaction is required. Browser requests go to CoinGecko, GeckoTerminal and the repository’s public snapshot branch. A rate limit or failed read can leave individual sections unavailable.

The static demo uses English intent recognition, deterministic evidence checks and a rule-based choice of follow-up. **Choose the next check** can use Gemini through the [optional Worker](docs/public-demo-bridge.md). The model selects one permitted check. Guardian verifies the data and renders the result. The existing expert chat also requires its configured server. The Agent view shows simulation and saved records. Historical cases are labeled separately.

## Reproduce the tests

```sh
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
bash scripts/check-no-secrets.sh .
npx playwright install chromium
npm run test:browser
npm run test:browser -- --live
npm run test:browser -- --live --bonk --only
```

Run the live commands separately to respect public limits. The default browser suite intercepts market calls. The two live commands use current responses. Add `--capture` to refresh screenshots from a live run. If Chromium is already installed, use `CHROMIUM_PATH` or the automatic `/usr/bin/chromium` path. On Linux, the full Node suite also uses Bash, Git and flock. It includes optional external probes which may skip on rate limits. See [test evidence](docs/verification.md).

## Release and operations

The existing [GitHub Pages URL](https://gorustt.github.io/long-tail-rebalancer/) follows `main`. Check its deployed revision before using it to present this branch. Deploy the optional Worker first if using server-backed features. The static review build is independent of production. There is no order placement, automatic trading or new signing path.

- [Architecture and decisions](docs/architecture.md) and [provider and chain contracts](docs/integrations.md)
- [Phone home](docs/screenshots/chat-phone.png), [new pools](docs/screenshots/discovery-phone.png), [young pool](docs/screenshots/pool-phone.png), [Bitcoin](docs/screenshots/market-phone.png), [BONK](docs/screenshots/bonk.png) and [saved Radar](docs/screenshots/new-radar.png)
- [Collector](docs/data-collector.md), [locked decisions](docs/proof-of-decision.md), [discovery](docs/radar-discovery.md), [scoreboard](docs/scoreboard-sb2.md) and [engine reference from the previous release](ENGINE.md)

Market data by [CoinGecko](https://www.coingecko.com/en/api/) and [GeckoTerminal](https://www.geckoterminal.com/). Research and simulation only. No investment advice or guarantee of safety.
