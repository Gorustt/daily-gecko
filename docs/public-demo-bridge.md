# Optional Cloudflare Worker

Run the public-data chat without credentials using `npm run demo`. To enable server-backed analysis, deploy [the Worker](../worker/guardian-api.mjs) and set the public origin as described below. The page probes health before it enables Worker tools. The private static review deployment does not contain a bridge address.

| Route | Scope |
|---|---|
| `GET /api/health` | Enabled features, model name, quota and cache policy. The browser checks `coingecko` plus `receipts` for onchain routing and `nextCheck` for follow-up selection. |
| `GET /api/cg/<path>` | Allowlisted Solana onchain calls, including search, pools, swaps, candles and metadata. The existing wallet view also supports read-only Solana balance and trade queries subject to provider entitlement. |
| `POST /api/next-check` | Bounded numeric evidence, availability flags and a fixed intent. Returns one validated tool name. Errors trigger a labeled local choice. |
| `POST /api/chat` | Existing research and expert queries, including saved Radar evidence and live market reads. The server may send question text and evidence to the configured model. Avoid entering secrets or private information. |
| `POST /api/ask-v2` | Existing opt-in experimental path when enabled. Excluded from the default demo. |
| `GET /api/quote` | Existing practice quote, no signing or order execution. |

[Worker configuration](../worker/wrangler.toml) defaults to the Pro host. Set `COINGECKO_TIER` to `demo` for a Demo credential. The tier setting does not imply entitlement. Health flags indicate configuration, so test each enabled feature on the deployed origin.

## Limits

- Each CoinGecko answer is cached 60 seconds per address and query.
- Per IP: 30 CoinGecko reads and 6 chat questions a minute (Cloudflare's
  free rate-limit binding, with an in-memory fallback).
- Chat: at most 300 questions a day in total (`CHAT_DAILY_LIMIT`), 300
  characters each.
- Quota brakes, read from CoinGecko's `/key` every 10 minutes:
  - at 70% of the monthly credit, the heavy endpoints (trades, OHLCV,
    holders chart, top traders, new pools) stop, the cache grows to 5
    minutes and the per-IP limit drops to 10 a minute;
  - at 80%, every live CoinGecko read stops, so the collector keeps its
    budget.
- Only `https://gorustt.github.io` may call it from a browser (CORS).
- The monthly brake depends on an available Pro usage response. With no usage response the per-IP limits remain. A failed or braked bridge read stays unavailable. Eligible saved observations appear separately.

## Setup (owner, once, free)

1. Create a free Cloudflare account at dash.cloudflare.com, open
   **Workers & Pages** once and pick a `workers.dev` subdomain.
2. Create an API token: My Profile → API Tokens → Create Token → template
   **Edit Cloudflare Workers**. Copy the token and your **Account ID**
   (Workers & Pages overview, right side).
3. In the GitHub repo → Settings → Secrets and variables → Actions:
   - Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
   - (Check `COINGECKO_API_KEY` and `CHAT_API_KEY` for the services you own. The deploy job
     copies them into the Worker as Worker secrets.)
4. Run **Deploy public demo bridge (Cloudflare Worker)** in the Actions
   tab. The log shows the Worker address,
   `https://guardian-api.<your-subdomain>.workers.dev`.
5. Add the repo **variable** `GUARDIAN_API_URL` with that address (no
   trailing slash), then re-run **Deploy dashboard to GitHub Pages**. The
   page reads the address from a meta tag set at deploy time.

`scripts/check-no-secrets.sh` runs before every Worker deploy and fails
on any key-shaped value in the repo.
