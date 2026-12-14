// The model can choose one of the permitted reads. It never gets names,
// addresses, conversation text, or the ability to generate a link or answer.
const numeric = ['poolAgeMinutes','liquidityUsd','priceChangePct','singleLegTrades','largestInitiatorPct','top10Pct'];
const flags = ['mintEnabled','freezeEnabled','tradesRead','infoRead'];
const tools = ['risk','activity','exit'];

export function validateEvidence(input) {
  if (!input || typeof input !== 'object' || !tools.concat('overview','change','move','monitor','liquidity').includes(input.intent)) return null;
  const facts = { intent:input.intent };
  for (const k of numeric) {
    const v = input[k];
    if (v !== null && (!Number.isFinite(v) || v < (k === 'priceChangePct' ? -100 : 0) ||
      (k === 'largestInitiatorPct' || k === 'top10Pct') && v > 100)) return null;
    facts[k] = v;
  }
  for (const k of flags) {
    if (![true,false,null].includes(input[k])) return null;
    facts[k] = input[k];
  }
  if (facts.liquidityUsd === null && facts.priceChangePct === null && !facts.tradesRead && !facts.infoRead) return null;
  return facts;
}

export async function selectNext(env, facts, post) {
  const options = tools.filter(t => t !== facts.intent);
  const base = String(env.CHAT_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, '');
  const system = 'Select the single most useful next evidence check for this Solana pool. Prefer an unresolved risk or contradictory signal. ' +
    'risk checks mint, freeze, developer and holder concentration. activity checks sampled address concentration. exit checks for single-leg historical sales. ' +
    'Null is unknown. Never assume a missing check passed. Return only one permitted tool name.';
  try {
    const response = await post(base + '/chat/completions', {
      method:'POST', headers:{ 'content-type':'application/json', authorization:'Bearer ' + env.CHAT_API_KEY },
      body:JSON.stringify({ model:env.CHAT_MODEL || 'gemini-3.1-flash-lite', temperature:0, max_tokens:32,
        messages:[{ role:'system', content:system }, { role:'user', content: JSON.stringify({ facts,options }) }] })
    },4500);
    if (!response.ok) return null;
    const tool = (await response.json())?.choices?.[0]?.message?.content;
    return typeof tool === 'string' && options.includes(tool.trim()) ? tool.trim() : null;
  } catch { return null; }
}
