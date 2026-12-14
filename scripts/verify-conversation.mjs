// Live contract check. Uses the existing public Guardian API without exposing a provider key.
import assert from 'node:assert/strict';
const api = process.env.GUARDIAN_API_URL;
assert.ok(/^https:\/\/guardian-api\.[a-z0-9-]+\.workers\.dev$/.test(api), 'Expected the Guardian Worker origin');
const health = await fetch(api + '/api/health', {signal:AbortSignal.timeout(12000)});
assert.equal(health.status,200);
const { chat, model, coingecko, brake } = await health.json();
console.log('Guardian health', { chat, model, coingecko, brake });
assert.ok(chat && model?.startsWith('gemini-'));
for (const question of ['Cek token triplet','Can you look up the token Claudia on Solana?']) {
  const response = await fetch(api + '/api/ask-v2', { method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({question}), signal:AbortSignal.timeout(30000) });
  const b = await response.json();
  const reader = b.plan?.reader || b.receipt?.reader;
  console.log('Guardian answer', { question, http:response.status, reader, status:b.status, choices:b.candidates?.length, facts:b.evidence?.length });
  assert.equal(response.status,200);
  assert.equal(reader,'model','A fallback or configured key alone is not evidence of live Gemini');
  assert.ok(b.candidates?.length > 1 || b.evidence?.length);
}
