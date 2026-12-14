// Same-origin facade for the owner-private preview. The existing Guardian
// service holds the provider keys and enforces its model and quota policies.
// The server constructs new requests. No visitor headers, cookies or tokens
// are forwarded, and callers cannot choose the upstream.
export function guardianPreview(assets, service) {
  if (!/^https:\/\/guardian-api\.[a-z0-9-]+\.workers\.dev$/.test(service)) throw Error('Invalid Guardian service');
  const methods = new Map([['/api/health','GET'],['/api/chat','POST'],['/api/ask-v2','POST'],['/api/next-check','POST']]);
  const types = {html:'text/html',css:'text/css',mjs:'text/javascript',js:'text/javascript',json:'application/json'};
  const failure = (error,status) => Response.json({error},{status,headers:{'cache-control':'no-store'}});
  return {async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    // Only the concrete Solana reads the research client needs.
    const market = /^\/api\/cg\/onchain\/networks\/solana\/(?:tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/(?:info|pools)|pools\/[1-9A-HJ-NP-Za-km-z]{32,44}(?:\/trades)?|(?:trending|new)_pools)$/.test(path);
    const search = path === '/api/cg/onchain/search/pools';
    if (!methods.has(path) && !market && !search) {
      const name = path === '/' ? 'index.html' : path.slice(1);
      if (!Object.hasOwn(assets,name) || !['GET','HEAD'].includes(request.method)) return new Response('Not found',{status:404});
      return new Response(request.method === 'HEAD' ? null : assets[name], {headers:{
        'content-type':types[name.split('.').at(-1)]+'; charset=utf-8',
        'cache-control':'private, no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer'
      }});
    }
    if (market || search) {
      if (request.method !== 'GET') return failure('BAD_REQUEST',400);
      const q = url.searchParams;
      if (search && (q.get('network') !== 'solana' || !/^[A-Za-z0-9 _.-]{2,32}$/.test(q.get('query') || ''))) return failure('BAD_QUERY',400);
      for (const [k,v] of q) {
        if (q.getAll(k).length !== 1 || !(search && ['query','network'].includes(k) || k === 'include' && v === 'base_token,quote_token')) return failure('BAD_QUERY',400);
      }
    } else if (request.method !== methods.get(path) || url.search) return failure('BAD_REQUEST',400);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return failure('ORIGIN_NOT_ALLOWED',403);
    // Cloudflare Workers accepts manual or follow for redirect mode.
    // Never follow redirects away from the fixed Guardian service.
    const init = { method:request.method, redirect:'manual' };
    if (request.method === 'POST') {
      if (!request.headers.get('content-type')?.startsWith('application/json')) return failure('EXPECTED_JSON',415);
      if (Number(request.headers.get('content-length')) > 4096) return failure('TOO_LARGE',413);
      const raw = await request.text();
      if (raw.length > 4096) return failure('TOO_LARGE',413);
      let body;
      try { body = JSON.parse(raw); } catch { return failure('BAD_REQUEST',400); }
      if (path === '/api/ask-v2') {
        if (typeof body?.question !== 'string' || !body.question.trim() || body.question.length > 500) return failure('BAD_QUESTION',400);
        body = {question:body.question};
      }
      init.headers = {'content-type':'application/json'};
      init.body = JSON.stringify(body);
    }
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(),24000);
    init.signal = controller.signal;
    const label = market || search ? 'onchain' : path;
    try {
      const upstream = await fetch(service + path + url.search,init);
      if (!upstream.ok) console.error('Guardian service HTTP', label, upstream.status);
      if (upstream.status >= 300 && upstream.status < 400) return failure('UNEXPECTED_REDIRECT',502);
      if (!upstream.ok) return failure(upstream.status === 429 ? 'CHAT_RATE_LIMITED' : 'BRIDGE_UNAVAILABLE',upstream.status);
      const result = await upstream.json();
      const headers = {'cache-control':'no-store'};
      if (path === '/api/health') {
        result.previewMarkets = !!result.coingecko;
        console.log('Guardian service ready', !!result.chat, !!result.coingecko);
      }
      if (path === '/api/ask-v2') console.log('Guardian reader', result.plan?.reader === 'model' || result.receipt?.reader === 'model' ? 'model' : 'other');
      if (market || search) {
        for (const k of ['x-guardian-cache','x-guardian-retrieved']) {
          if (upstream.headers.has(k)) headers[k] = upstream.headers.get(k);
        }
        // A previous bridge version only marks cache hits. Never date those
        // as a fresh provider observation.
        if (headers['x-guardian-cache'] === 'hit' && !headers['x-guardian-retrieved']) headers['x-guardian-age'] = 'unknown';
      }
      return Response.json(result,{headers});
    } catch (err) {
      // Log only runtime error class and safe categories, never payloads.
      const message = String(err?.message || '');
      const category = ['redirect','network','blocked','forbidden','fetch','dns','timeout','limit','disallowed','invalid','JSON','internal']
        .find(w => message.toLowerCase().includes(w.toLowerCase())) || 'other';
      console.error('Guardian service failed', label, err?.name, category);
      return failure('BRIDGE_UNAVAILABLE',502);
    } finally { clearTimeout(deadline); }
  }};
}
