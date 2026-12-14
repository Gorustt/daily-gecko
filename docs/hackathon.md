# Guardian AI · submission kit

**Proposed track** — AI Agents with CoinGecko Data, CoinGecko × Superteam Long Tail Hackathon.

## Submission status

The [Superteam event page](https://superteam.fun/earn/hackathon/long-tail) was unreachable through this environment on 14 December 2026. The old Earn host redirected to the blocked domain. The [owner’s 4 December plan](../planning/guardian-ai-v2-stage-e-implementation-plan-2026-12-04.md) gives 16 December at 06:59 WIB, equivalent to **15 December 2026 at 23:59 UTC**. Treat that as a provisional planning cutoff. Official deadline, eligibility, allowed prior work, track name, judging weights, video limit and required form fields still need organizer confirmation. These drafts cover likely questions. They are not an official form transcript.

## Copy for the application

### What does Guardian AI do?

Guardian AI is a conversational research assistant for Solana’s long tail. A trader can pick the right token among lookalikes, test whether a price move appears across pools, see who accounts for the sampled activity and check for past sales near a chosen amount. Each answer keeps the evidence, its age and its limits together. A separate CoinGecko market view puts larger assets in context.

### Who needs it and why?

A trader finds a fresh pair with large turnover. The displayed liquidity does not tell them whether addresses repeatedly traded with the pool, whether a few initiators account for most of the value or whether comparable sales actually occurred. Guardian lets them ask those questions in sequence without silently switching markets. No wallet connection is required.

### Where is the agent?

The research loop resolves the subject, chooses relevant reads, validates each observation and keeps the verified pair for the next question. A scheduled Solana collector separately discovers pools, evaluates versioned rules and records simulated outcomes. With the optional Worker, Gemini can choose a follow-up from three evidence checks. It receives bounded facts and cannot change the identity, author a price or trade. The standalone build uses a rule-based selector and names it in the response. The model integration has fixture coverage and still needs a live credentialed check.

### How does the project use CoinGecko?

Guardian uses CoinGecko search and a paired USD market read for listed assets. GeckoTerminal or CoinGecko Onchain supplies Solana search, pool lists, new and trending pools, recent trades and token metadata. Swap direction is checked against the exact pair. Partial windows, late timestamps and unavailable fields constrain the answer. [Integration details](integrations.md)

### Why Solana?

The base mint, quote mint, AMM pool and swap signatures make an investigation auditable. Multiple venues for the same mint can disagree. Guardian compares like pairs and keeps subsequent questions on the chosen pool. Comparable examples link to Solana Explorer. The existing collector can commit decision hashes on devnet. The chat cannot sign or execute a trade.

### What changed in this development cycle?

The repository already had a collector, locked experiments, practice portfolio, decision logs, Worker, market checks and recorded cases. This release introduced a keyless live chat route, shared pair verification, explicit disambiguation, bounded follow-ups, sampled initiator concentration, reserve rechecks, global context, a constrained model tool selector, a responsive chat interface and live browser evaluation. The [verification report](verification.md) separates new results from historical records.

### What differentiates Guardian?

Ask “What about $500?” after checking one token. Guardian can show relevant past sales or say it found none, with the same mint, pool, time and sample scope. On 14 December at 10:42 UTC, a real BONK pool showed roughly $180,400 in reported liquidity. None of the 300 returned rows yielded a qualifying single-leg sale near $500. That observation does not establish that selling $500 was impossible. [See the actual report](screenshots/sale.png).

### Links and disclosures

- [Source repository](https://github.com/Gorustt/long-tail-rebalancer) · release branch `guardian/evidence-chat`. Use a reachable immutable revision in the submission.
- [Production target](https://gorustt.github.io/long-tail-rebalancer/) · verify the new release from a signed-out browser before providing it to judges. A private review URL is unsuitable for judging.
- [Product screenshots](screenshots/) · [test evidence](verification.md) · [architecture](architecture.md).
- The video still needs recording, upload and a public playback check. Team identity and eligibility should come directly from the owner. No application has been submitted.

## Demo script · 2 minutes 35 seconds

Use a real browser with current requests. Read the actual values on screen. If the provider returns an error, identify the missing check. Use the clearly labeled replay for a historical example. Never present an earlier screenshot as a current quote.

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:25 | Start with an actual BONK report. Show the pool address and liquidity, then type **What about $500?** | “How much could I sell here? The reserve figure alone can’t tell me. Guardian checks this exact pool for recent single-leg sales near $500. Here’s what the sample actually contains.” Read the result, including a zero-match outcome. |
| 0:25–0:47 | Open **Sources & full addresses**. Show the read time, both mints and pool. Select a sale link only if present. | “These are the identifiers and the time behind this answer. A historical sale is evidence of a past trade. Today’s proceeds are still unknown.” |
| 0:47–1:08 | Ask **Is the volume organic?** Show the sample and initiating addresses. | “Guardian checks swap direction from the pair, then separates single-leg transactions for concentration. A router can aggregate users, so high concentration is a reason to investigate.” |
| 1:08–1:30 | Choose **Holder risks**, then **Choose the next check**. Keep the selection label in frame. | “Which controls remain active? Are holder figures available? Guardian chooses a follow-up and runs it on the same pool.” Name Gemini only if the screen explicitly reports an AI selection. |
| 1:30–1:48 | After a minute, ask **What changed?** | “Here’s the next read. A change in USD reserves can come from price alone.” If cached or unavailable, explain why the comparison was withheld. |
| 1:48–2:08 | New chat → **New pairs**. Choose a young pool by address, then open Radar → **New pairs**. | “A new pool may have minutes of history. Guardian withholds a full-hour move until it has enough history. Radar shows what the scheduled collector saw at its own timestamp.” |
| 2:08–2:25 | Return to chat, start a new thread and select **Market context**. | “For Bitcoin, we use CoinGecko’s listing and a time-aligned market comparison. A global quote can’t answer questions about a Solana pool.” |
| 2:25–2:35 | Close on the evidence and monitoring guidance. | “Guardian helps you check the claim, see the gaps and decide what to watch next. No wallet or order required.” |

## Competitive research · 14 December 2026

These observations come from public product pages and repositories. No paid or signed-in features were tested. The trade-offs below describe the workflows shown. Hackathon affiliations are self-reported, with no verified submission or placement.

| Source | Useful workflow | Design implication for Guardian |
|---|---|---|
| [Minara](https://minara.ai/home) | Combines market signals, strategy backtests, positions and execution-oriented workflows. | A user can move quickly from an idea to action. Guardian stops at historical evidence because its scope excludes trading. Show a concrete next question after every report. |
| [Nansen](https://nansen.ai/) | Wallet labels, leaderboards, early opportunities and ongoing agent ideas across chains. | Curated labels can give wallet activity context. Guardian has no comparable identity graph. Say “initiating address” and disclose routing effects. |
| [Bankr](https://github.com/BankrBot/skills) | Modular agent tools, wallet workflows and a separate EVM token-risk analysis skill. | Keep a limited tool set. Solana evidence and EVM risk findings are not interchangeable. |
| [Token Due Diligence Agent](https://github.com/cisc13c-ship-it/coingecko-long-tail) | CLI research reports trace price-move hypotheses to market and onchain sources. | Citations alone provide little differentiation. Preserve a specific market across a sequence of challenges on mobile. |
| [ExitDepth](https://github.com/Inclover05/coingecko-long-tail) | Compares a position’s reference valuation with size-specific exit quotes. | A quote answers a different question from an observed trade. Show the tolerance, sample and signature for the latter. |
| [TailWatch](https://github.com/gepewe1/tailwatch) | New-pool screening, survival scoring, transparent weights and launchpad funnels. | Use discovery as a starting point. Keep Guardian’s existing experiment history and avoid another unvalidated score. |

## Internal assessment

This is a product review using the requested internal weights. It is not an organizer score or a prediction of placement. The baseline represents the local, no-Worker experience with saved collector data.

| Criterion | Initial | Release | Reason for the remaining gap |
|---|---:|---:|---|
| Usefulness | 13/25 | 20/25 | Works for supported questions. No guaranteed fill or comprehensive identity coverage. |
| Intelligence | 10/25 | 15/25 | Better scoped evidence and contradiction handling. English routing is bounded and live Gemini remains unverified. |
| CoinGecko and Solana | 14/20 | 17/20 | Real pool and trade checks. Paid coverage and independent chain checks remain open. |
| Reliability | 9/15 | 12/15 | Extensive regression tests. External quotas and production verification remain risks. |
| User experience | 5/10 | 8/10 | Tested compact and desktop chat. Physical devices and first-time usability studies remain untested. |
| Originality | 3/5 | 4/5 | Pair continuity and the transition from flow to size evidence are distinctive. Others also offer sourced explanations. |
| **Total** | **54/100** | **76/100** | **Ready for a supervised demonstration. Public submission remains pending.** |

## Release checklist

- [x] Isolate development work, preserve locked configurations and keep production untouched.
- [x] Build, test the actual browser, inspect screenshots and validate Pages packaging.
- [x] Prepare release documentation, source explanations, project answers and timed script.
- [x] Publish an owner-only static review copy.
- [ ] Verify rules, deadline, required fields, attribution, prior-work policy and video duration with Superteam.
- [ ] Confirm the source revision is accessible, release the reviewed changes through the existing production process and test the public URL signed out.
- [ ] Verify the optional Worker, actual account access and Gemini selection before making a live AI claim.
- [ ] Record and upload the demo, add its URL, check playback and complete owner-specific fields.
- [ ] Submit through the official portal and retain its confirmation.
