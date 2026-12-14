# Daily Gecko

**Know what changed, not just what pumped.**

[Read the public edition](https://daily-gecko.workspace-ma-0770.chatgpt.site/) · [What Changed?](https://daily-gecko.workspace-ma-0770.chatgpt.site/#changes) · [Submission and demo](daily/SUBMISSION.md)

Daily Gecko is an independent crypto publication for readers who want to check the numbers behind a headline. No login, model, wallet or trade execution is involved.

- **Daily Brief** generates a UTC edition from market totals, BTC, ETH, SOL, large-cap breadth, standout movers and Solana activity. Click a price to see the sampled seven-day range.
- **Narrative Radar** compares 18 selected categories by 24-hour cap change and volume. Open a theme for CoinGecko’s leading assets. Category supply and membership can shift, so the figures cannot establish fund flows.
- **Early Discovery** inspects actual Solana pools. Pace divides the last 5m volume by half the preceding 10m volume only when a full 15m window and positive denominator exist. Coverage and mint metadata vary.
- **What Changed?** joins saved readings on mint **and** pool. The change in two rolling volumes is different from volume traded between reads. Top-holder and narrative shifts use percentage points. New arrivals are relative to the sample.

## Run it

Use Node 22+ from the repository root. The publication has no production package dependencies. [Environment example](.env.example) lists an optional port.

```sh
node daily/serve.mjs
# Open http://127.0.0.1:3811/
```

For browser verification, run `npm ci --ignore-scripts`, then `CHROMIUM_PATH=/usr/bin/chromium node daily/check.mjs` in another terminal. Pass the published URL as the last argument to check the live site. Screenshots go to `/tmp/daily-review`.

## How CoinGecko API is used

`daily/feed.mjs` reads CoinGecko `/global`, `/coins/markets`, `/coins/categories`, GeckoTerminal Solana new, trending and multi-pool feeds, and the existing [Guardian collector](https://github.com/Gorustt/long-tail-rebalancer/tree/guardian-data/snapshot).

## How Solana is used

The discovery feed verifies both sides of Solana DEX pools and binds the base mint to its exact pool address. The change engine compares USD reserves, rolling turnover and token concentration at separate read times. It reuses Guardian’s Solana address, pair and display validation, archived Radar observations, activity summary and mint metadata. [Guardian’s original README](https://github.com/Gorustt/long-tail-rebalancer/blob/daily-gecko/edition/GUARDIAN.md) documents the separate legacy system.

## Built during the hackathon, December 14, 2026

This standalone repository preserves the history of the [original Daily Gecko branch](https://github.com/Gorustt/long-tail-rebalancer/tree/daily-gecko/edition) through [d85db59](https://github.com/Gorustt/long-tail-rebalancer/commit/d85db59096aa1f674bb6cb5392c8b200d775cf8b). The [publication](daily) still uses the original data collectors. The previous Guardian interface and production branch are unchanged. New work includes the editorial interface and artwork, daily generator, category index, volume pace, comparison engine, timestamp controls and publication Worker. The build reuses the existing Worker delivery pattern. `node daily/build.mjs` outputs `dist/daily/index.mjs`. Bind R2 as `BUCKET` to retain observations across restarts. The deployed site reads the dedicated Cloudflare edition Worker with the project’s server-side CoinGecko Pro integration and a shared KV cache. It uses CoinGecko’s GeckoTerminal-powered `/onchain/networks/solana` endpoints. The public APIs are the fallback and local default. Local use keeps updates in memory. `node daily/capture.mjs` updates the dated recovery copy using public endpoints.

The first read after ten minutes triggers a refresh. Each failed feed retains its last observation. Baselines rotate after at least six hours of observed coverage. This is sampled research with gaps, variable provider lag and no guarantees of liquidity or token safety. Figures are in USD. Data by [CoinGecko](https://www.coingecko.com/) and [GeckoTerminal](https://www.geckoterminal.com/).

## Vercel

Deploy from the repository root using the included `vercel.json`. Only public assets are copied. The same-origin `/api/edition` route forwards to the existing Cloudflare Worker. No provider keys are required by the frontend. The manual production workflow uses a Hobby workspace and the repository secret `VERCEL_TOKEN` for initial publication.

## Release screenshots

Real Chromium captures from December 14, 2026. Current values will differ.

[![Daily Brief on desktop](daily/screenshots/brief-1440.png)](daily/screenshots/brief-1440.png)

| What Changed? on mobile | Narrative Radar | Early Discovery |
| --- | --- | --- |
| <img src="daily/screenshots/changes-390.png" width="145" alt="Matched Solana liquidity observations"> | ![Category comparisons](daily/screenshots/radar-1440.png) | ![New and emerging pools](daily/screenshots/discovery-1440.png) |
