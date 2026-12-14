// Public, read-only research. Only a validated asset selector leaves the page.
// The Worker shares the pair, swap, exit-size and movement checks with this path.
import { safeName, validChatAddress } from './identity.mjs';
import { verifyPool, verifiedTradeSample, buildExitEvidence, exitIntent } from './exit-evidence.mjs';
import { buildMovement, sampledTradeActivity, sellingHypothesis } from './movement.mjs';

const GT = 'https://api.geckoterminal.com/api/v2';
const CG = 'https://api.coingecko.com/api/v3';
const SOL = GT + '/networks/solana';
const INCLUDE = 'include=base_token,quote_token';
const HOUR = 3600000;
const coinId = /^[a-z0-9][a-z0-9_-]{0,95}$/;
const addr = s => typeof s === 'string' && validChatAddress(s);
const key = s => String(s ?? '').trim().normalize('NFKC').toLowerCase();
const symbol = s => safeName(s)?.toUpperCase();
export const gtLink = (type, id) => 'https://www.geckoterminal.com/solana/' + type + '/' + id;
export const cgLink = id => 'https://www.coingecko.com/en/coins/' + id;
const n = (v, lo = 0, hi = Number.MAX_VALUE) => {
  if (typeof v !== 'number' && !(typeof v === 'string' && /^-?\d+(\.\d+)?(?:e[+-]?\d+)?$/i.test(v))) return null;
  return Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : null;
};
const count = v => Number.isSafeInteger(n(v)) ? +v : null;
const authority = v => v === true || v === 'yes' ? 'Enabled' : v === false || v === 'no' ? 'Disabled' : 'Unknown';
const problem = message => ({ error: message });
const missing = 'No exact match from the provider. Check the spelling or paste the complete Solana mint or pool address.';
const limited = 'Rate limit reached. Wait a minute before checking again.';
const invalid = 'Use a complete 32-byte Solana mint or pool address. For other networks, use a CoinGecko asset name or cg:ID.';

// Per-tab budget, not a proxy. Never replace an upstream failure with invented values.
export function client(fetcher = fetch, now = Date.now, timeout = 6500, bridge = () => '') {
  const cache = new Map(), pending = new Map(), cooldown = new Map(), calls = new Map();
  return async function read(url, ttl = 60000) {
    // Use the site's quota-braked CoinGecko bridge when available. Never
    // retry a braked or rate-limited call through another endpoint.
    const api = url.startsWith(GT + '/') && bridge(url);
    const endpoint = api ? api + '/api/cg/onchain' + url.slice(GT.length) : url;
    const host = new URL(endpoint).origin, start = now(), hit = cache.get(endpoint);
    if (hit && start - hit.at < ttl) return { ...hit, cached: true };
    if (pending.has(endpoint)) return pending.get(endpoint);
    const recent = (calls.get(host) || []).filter(t => start - t < 60000);
    const pause = cooldown.get(host);
    if (pause?.until > start) return problem(pause.message);
    if (recent.length >= 20) return problem(limited);
    calls.set(host, [...recent, start]);
    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      try {
        const r = await fetcher(endpoint, { signal: controller.signal, credentials: api ? 'same-origin' : 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
        if (r.status === 429) {
          const seconds = n(r.headers.get('retry-after'), 1, 3600) ?? 60;
          cooldown.set(host, { until:now() + seconds * 1000, message:limited });
          return problem(limited);
        }
        if (r.status === 404) return { ...problem(missing), absent: true };
        if (!r.ok) return problem('Provider unavailable (HTTP ' + r.status + '). Try again later.');
        const body = await r.json();
        if (!body || typeof body !== 'object' || body.error || body.errors) throw Error();
        const cached = !!api && r.headers.get('x-guardian-cache') === 'hit';
        const retrieved = api && Date.parse(r.headers.get('x-guardian-retrieved'));
        const undated = cached && !Number.isFinite(retrieved) && r.headers.get('x-guardian-age') === 'unknown';
        if (cached && !Number.isFinite(retrieved) && !undated) return problem('The provider cache timestamp could not be verified.');
        const result = { body, undated, at: retrieved || now(), url, cached, provider:api ? 'CoinGecko Onchain' : url.startsWith(CG) ? 'CoinGecko' : 'GeckoTerminal' };
        if (cache.size >= 36) cache.delete(cache.keys().next().value);
        cache.set(endpoint, result);
        return result;
      } catch {
        // Some provider failures (including CORS errors) do not expose
        // an HTTP status. Avoid immediately repeating failed requests.
        if (!(cooldown.get(host)?.until > now() + 12000)) cooldown.set(host, {
          until:now() + 12000, message:'Provider temporarily unavailable. Retry in a few seconds.'
        });
        return problem(controller.signal.aborted ? 'Provider timed out. Try again later.' : 'Provider unavailable or response unreadable. Try again later.');
      } finally { clearTimeout(timer); }
    })();
    pending.set(endpoint, request);
    try { return await request; } finally { pending.delete(endpoint); }
  };
}

const ordinal = /^(?:(?:check|show|pick|choose|analyze)\s+)?(?:the\s+|option\s+|#)?(first|second|third|fourth|fifth|[1-5])(?: one)?$/i;
const ordinals = ['first','second','third','fourth','fifth'];
const globalNames = /^(?:btc|bitcoin|eth|ethereum|sol|solana|doge|dogecoin|xrp|cardano|bnb|sui|litecoin|avax)$/i;
const DISCOVER = /^(?:(?:show(?: me)?|find|what are|which are|list|check)\s+)?(?:the\s+)?(?:latest\s+)?(?:solana\s+)?(new|newest|trending)(?:\s+solana)?\s*(?:pairs|pools|tokens|coins)?(?: on solana| now| today)?$/i;
const topic = q => /\b(?:organic|wash|fake|artificial|suspicious|bots?|real (?:volume|trading)|concentrated trading)\b/i.test(q) ? 'activity'
  : /\b(?:changed|changes since|refresh|recheck|again)\b/i.test(q) ? 'change'
  : /\b(?:risk\w*|safe\w*|holders?|ownership|authorit\w*|dev\w*|freeze|minting|honeypot|rug|concentrat\w*)\b/i.test(q) ? 'risk'
  : /\b(?:why|mov\w+|fall\w*|drop\w*|rise|rose|up|down|pressure|pumping|dumping|rall\w+)\b/i.test(q) ? 'move'
  : /\b(?:liquidity|liquid|reserves?|volume|depth)\b/i.test(q) ? 'liquidity'
  : /\b(?:watch|monitor|next|unknown|missing)\b/i.test(q) ? 'monitor' : 'overview';

// Only normalize conversational scaffolding. Preserve names, case-sensitive
// addresses, dollar amounts and explicit time windows verbatim.
export function language(text, previous = 'en') {
  if (/\b(?:cek(?:in)?|tolong|bantu|koin|bagaimana|gimana|yang|nomor|apakah|apa|risiko(?:nya)?|aman|bisa|kalo|kalau|berapa|kenapa|naik|turun|jual|beli|organik|likuiditas(?:nya)?|harga(?:nya)?|holdernya|volumenya|ini|itu|sekarang|jam|pantau|pilih|coba|analisa|analisis|dong|jelaskan|jelasin|cari|periksa|pegang|terbesar)\b/i.test(text)) return 'id';
  return /\b(?:check|what|why|how|which|the|is|are|can|look|show|first|second|risk|liquidity|please|about|analyze|analyse|tell|any|should|who|sell)\b/i.test(text) ? 'en' : previous;
}

function natural(text) {
  let q = text.trim().replace(/[?.!]+$/, '').replace(/\s+/g,' ').trim()
    .replace(/^(?:(?:hi|halo|hey|hai)(?: guardian)?[, ]+|(?:please|could you|can you|would you|tolong|mohon|coba|bisa|bantu|boleh|minta|dong) +(?=(?:please|bantu|tolong|coba|cek|cari|periksa|analisa|analisis|lihat|jelas|check|look|analyse|analyze|research|tell|show|investigate|find|review|give)\b))+/i,'')
    .replace(/(?:[, ]+(?:dong|ya|deh|nih|please|sekarang|sih|bang|gak|nggak|ga|kah|buat saya|for me))+$/i,'');
  const range = / (?:dalam |selama |over (?:the )?last )?(24|1) ?(?:jam|hours?|h)(?: terakhir)?$/i.exec(q);
  if (range && !/\b(?:pool|mint)\s+\S{32,}/i.test(q)) return natural(q.slice(0,range.index)) + (range[1]==='24'?' today':' now');
  if (/^(?:who are (?:its |the )?(?:biggest|top|largest) holders|who owns (?:it|this token)|how concentrated (?:are|is) (?:the |its )?(?:holders?|ownership)|siapa (?:pemegang|holder) terbesar(?:nya)?|seberapa aman (?:ini|token ini)|bagaimana konsentrasi holder(?:nya)?)$/i.test(q)) return 'Check holders';
  const pick = /^(?:(?:pilih|cek|ambil|lihat|pakai|check|the|pick|choose|show|option|number|nomor|no\.?|opsi|yang|token|koin) )*#?(pertama|kesatu|kedua|ketiga|keempat|kelima|first|second|third|fourth|fifth|[1-5])(?: one| aja| gimana| itu)?$/i.exec(q);
  if (pick) {
    const word = key(pick[1]);
    return String(Number(word) || (['pertama','kedua','ketiga','keempat','kelima'].indexOf(word) + 1) || (ordinals.indexOf(word)+1) || 1);
  }
  if (/^(?:apa yang (?:harus |perlu |sebaiknya )?(?:saya |aku )?(?:pantau|dipantau|cek|dicek)(?: (?:berikutnya|selanjutnya))?|cek selanjutnya|lanjut|what should i look at next)$/i.test(q)) return 'Choose the next check';
  if (/^(?:apa (?:saja )?yang berubah|ada perubahan|cek ulang|cek lagi|bandingkan dengan tadi)$/i.test(q)) return 'What changed';
  if (/^(?:tampilkan |lihat |cek |cari )?(?:pool|token|koin|pair) (?:baru|terbaru)(?: di solana)?$/i.test(q)) return 'New Solana pools';
  if (/^(?:apa |lihat |cek |cari )?(?:(?:token|koin) )?(?:yang (?:lagi )?)?trending(?: di solana)?$/i.test(q)) return 'Trending on Solana';
  q = q.replace(/^(?:kalau|kalo|gimana kalau) (?:jual )?(?=\$)/i,'What about ')
    .replace(/^(?:apakah |apa )?(?:saya |aku )?bisa jual(?: token ini| ini)?/i,'Can I sell')
    .replace(/^(?:gimana|bagaimana) (?:dengan )?(?:likuiditas|likuiditasnya|kedalaman pool)(?: token (?:ini|itu))?(?: sekarang)?$/i,'How is liquidity')
    .replace(/^(?:gimana|bagaimana) (?:dengan )?(?:holder|holdernya|risikonya|risiko|keamanannya|keamanan|otoritasnya)$/i,'Check holders')
    .replace(/^(?:berapa |cek |bagaimana |gimana )?(?:harga|harganya)(?: (?:sekarang|token ini))?$/i,'Check price')
    .replace(/^(?:is |are |apakah |apa |cek |ada )?(?:the |its |this |ini |token ini )?(?:risks?|red flags?|aman|bahaya|berisiko|risikonya|risiko|holder(?:nya)?|top holders?|pemegang terbesar|mint authority|freeze authority)(?: (?:ini|itu|terkonsentrasi|terbesar|masih aktif|token ini|masih aman|untuk dibeli))?$/i,'Check holders')
    .replace(/^(?:is |apa |apakah |gimana |bagaimana |cek )?(?:the |its )?(?:volume(?:nya)?|aktivitas(?:nya)?|transaksinya|perdagangan(?:nya)?)(?: (?:ini|itu|token ini|terlihat))? (?:masih )?(?:organik|organic|asli|wajar|palsu|mencurigakan|real|suspicious|fake)$/i,'Is volume organic')
    .replace(/^(?:kenapa|mengapa|kok)(?: (?:harga(?:nya)?|dia|ini|token ini))?(?: (?:lagi|bisa))? (?:naik|turun|anjlok|pump|dump|bergerak)(?: (?:terus|tajam|hari ini))?$/i, m=>'Why is it moving'+(/hari ini/i.test(m)?' today':''))
    .replace(/^(?:how (?:deep|healthy) is (?:the |its )?liquidity|is (?:the |its )?liquidity (?:deep|healthy|good)|likuiditas(?:nya)?(?: (?:aman|sehat|bagus|gimana|berapa|cukup|bagaimana))?|volumenya(?: berapa)?)$/i,'Check liquidity')
    .replace(/^(?:is it|is this token) (?:risky|safe to buy)|^(?:ini|itu|token ini|token itu) (?:aman|berisiko)|^(?:holdernya|risikonya) (?:gimana|bagaimana|apa saja|apa)$/i,'Check holders')
    .replace(/^(?:why (?:has|did) (?:it|the price) (?:fallen|jumped|dropped|moved|spike|crash|move|pump|dump)|what is happening (?:to|with) it)$/i, 'Why is it moving');
  return q
    .replace(/^(?:cek(?:in)?|periksa|analisa|analisis|cari(?:kan)?|lihat|bahas|review|research|find|look (?:up|into)|give me (?:a |an )?(?:rundown|summary|report|overview) (?:on|of)|show me information about|tell me (?:more )?about|bagaimana dengan|gimana dengan|jelaskan|jelasin|info(?:rmasi)?(?: tentang)?)\s+/i,'Check ')
    .replace(/^(?:kenapa|mengapa|kok) (?:harga )?(?:token |koin )?/i,'Why is ')
    .replace(/^(?:apakah |apa )?(?:token |koin )?(.+?) (?:ini )?(?:aman|berisiko|layak dibeli)(?: untuk dibeli)?$/i,'Is $1 safe')
    .replace(/^(?:berapa |gimana |bagaimana |cek |check )?(?:likuiditas|harga|volume|risiko|holder|pemegang terbesar)(?: dari| untuk)? (?:token |koin )?(.+)$/i,(m,name)=>/holder|risiko|pemegang/i.test(m)?'Who controls '+name:/likuiditas|volume/i.test(m)?'How liquid is '+name:'Check '+name)
    .replace(/^(?:apakah |apa )?volume (?:token )?(.+) (?:organik|asli|mencurigakan)$/i,'Is $1 volume organic')
    .replace(/^(?:how (?:healthy|deep) is (?:the )?liquidity (?:for|of)|what is the liquidity of) /i,'How liquid is ')
    .replace(/^(?:what(?:'s| is) going on with|what do you know about|what can you tell me about|ada apa dengan|gimana|bagaimana) /i,'Check ')
    .replace(/^(check |is |why is |how liquid is |who controls )(?:(?:the |this )?(?:koin|coin|token) )/i,'$1')
    .replace(/ (?:lagi )?(naik|turun|anjlok|bergerak)(?: hari ini)?$/i,m=>' moving'+(/hari ini/i.test(m)?' today':''))
    .replace(/ di solana$/i,' on Solana').replace(/ hari ini$/i,' today');
}


export function plan(text, state = {}) {
  const q = natural(text);
  if (/^(?:check|cek|research|analyze) (?:token|coin|koin)$/i.test(q)) return null;
  if (/^(?:what is guardian|how does guardian|what did you|deep research|compare |explain )/i.test(text.trim())) return null;
  if (/^choose the next check$/i.test(q) && !state.facts) return problem('Select a pool again to start a fresh check.');
  if (/^(?:choose the next check|what should (?:i|we) (?:check|monitor|watch) next)$/i.test(q) && state.focus?.kind === 'pool') {
    return { ...state.focus, intent:'monitor', next:true, window:state.window };
  }
  const pick = ordinal.exec(q);
  if (pick && state.choices) {
    const pos = Number(pick[1]) || ordinals.indexOf(key(pick[1])) + 1;
    return state.choices[pos - 1]?.plan || problem('Choose one of the displayed options.');
  }
  if (state.choices?.length) {
    const ref = key(q).replace(/^(?:check|choose|pilih|yang|pakai) /,'');
    const hits = state.choices.filter(c => [c.listing && 'cg:'+c.listing,c.id && 'cg:'+c.id,c.dex,c.name].some(v => v && key(v) === ref));
    if (hits.length === 1) return hits[0].plan;
    if (/^(?:yang (?:paling )?(?:likuid|besar|likuiditasnya paling besar)|(?:the )?(?:most liquid|highest liquidity)(?: one)?)$/i.test(q)) {
      const sorted = state.choices.filter(c => c.reserve > 0).sort((a,b)=>b.reserve-a.reserve);
      if (sorted.length && sorted[0].reserve !== sorted[1]?.reserve) return sorted[0].plan;
    }
  }
  const discovery = DISCOVER.exec(q);
  if (discovery) return { list: key(discovery[1]) === 'trending' ? 'trending' : 'new' };
  if (/^(?:deep research|compare the same hours|check (?:1h|24h) (?:trade activity|price move)|check holder count|contract price|what wasn.t checked|what changed since i last checked|how far|market cg:|compare |vs |what did you|what is guardian|how does guardian|why does |explain |what is (?:liquidity|volume|market cap|a |an ))/i.test(q) ||
      /\b(?:entry|should i buy|worth buying|vs|versus|backtest|practice|portfolio|strategy|wallet|history|ath|7d|30d|7 days|30 days)\b/i.test(q)) return null;
  const exit = exitIntent(q);
  if (exit?.invalidSize) return problem('Use one amount in USD, for example “Can I sell $500 of BONK?”');
  const followSize = /^(?:what about |and |how about )?\$([\d,]+(?:\.\d{1,2})?)$/i.exec(q);
  const size = exit?.size ?? (followSize ? n(followSize[1].replaceAll(',',''), 0.01, 1e9) : null);
  if (followSize && size === null) return problem('Use one positive amount in USD.');
  const intent = exit || followSize ? 'exit' : /^who controls/i.test(q) ? 'risk' : topic(q);
  const details = { intent, size, window: /\b(?:24h|24 hours|today)\b/i.test(q) ? '24h' : '1h' };
  const cg = /^(?:(?:check|price of|market data for) )?cg:([a-z0-9][a-z0-9_-]{0,95})$/i.exec(q);
  if (cg) return { ...details, id: key(cg[1]) };
  const addresses = q.match(/\b[A-Za-z0-9]{32,}\b/g) || [];
  if (addresses.length > 1) return problem('Check one address at a time, or ask to compare two tokens.');
  if (/\b0x[a-f0-9]{6,}|[a-z0-9]{6,}(?:…|\.{2,})/i.test(q) || addresses.length && !addr(addresses[0])) return problem(invalid);
  if (addresses.length) return { ...details, address: addresses[0], kind: /\bpool(?: address)?\s*[:=]?\s*[A-Za-z0-9]{32,}/i.test(q) ? 'pool'
    : /\b(?:mint|ca|contract|token)(?: address)?\s*[:=]?\s*[A-Za-z0-9]{32,}/i.test(q) ? 'mint' : 'either' };
  if (/\b(?:ca|mint|contract|pool)(?: address)?\s*[:=]|\b(?:pool|mint|contract) address\b|^(?:check )?(?:ca|contract|mint|pool) (?!authority|risk|activity|liquidity|volume|evidence)\S+$/i.test(q)) return problem(invalid);
  const follow = q.replace(/(?: today| now| over (?:the )?(?:last )?(?:hour|24 hours)| in 24h)$/i,'');
  const contextWords = /^(?:what|how|is|why|are|did|does|can|should|show|check|about|and|the|its|it|this|that|i|we|me|any|to|for|on|of|there|healthy|still|next|look|like|activity|trading|trade|price|sell|buy|token|pool|moving|holders?|dev|data|a|more|risks?|liquidity|volume|pressure|organic|safe|wash|concentrated|suspicious|move|fall|rise|drop|up|down|monitor|watch|changed|unknown|missing|real|controls|authorities|again|recheck|refresh|since|last|time|my|doing|then|freeze|mint|authority|developer|concentration)$/i;
  const contextual = follow.split(/\s+/).every(word => contextWords.test(word)) &&
    /\b(?:it|its|token|risk\w*|safe|holders?|concentrated|dev|volume|organic|liquidity|activity|authority|authorities|price|changed|monitor|watch|recheck|refresh|unknown|missing|pressure)\b/i.test(follow);
  if (followSize || exit?.subject === '' || contextual) {
    if (!state.focus) return state.choices?.length ? {pending:true, ...details} : null;
    const window = /\b(?:1h|24h|24 hours|today|hour)\b/i.test(q) ? details.window : state.window || '1h';
    return { ...state.focus, ...details, window };
  }
  const market = /^(?:(?:show|check) )?(?:global |market |price of |market data for |what(?:'s| is) the price of )/i.test(q);
  const subject = exit?.subject ??
    q.replace(/^(?:who controls|is the (?:volume|activity|liquidity) (?:of|for|on)|what is happening with|what are the risks (?:of|for)|how concentrated are (?:the )?holders (?:of|for))\s+/i,'')
     .replace(/^(?:please )?(?:check|analy[sz]e|research|investigate|show me|tell me about|what about|how about|overview of|what(?:'s| is) happening (?:to|with)|why (?:is|did|has)|how (?:is|liquid is|safe is|risky is)|is|what(?:'s| is)|what are|assess|inspect)\s+/i,'')
     .replace(/^(?:the )?(?:token|coin|global market|market data|market|price|liquidity|volume|buy risk check|holder concentration|risks?|trading activity|holders?|global|pool evidence)(?: (?:of|for|on|in))?\s+/i,'')
     .replace(/(?:['’]s)? (?:on solana|doing|today|now|right now|price|safe(?: to buy)?|risky|risks?|liquid|liquidity(?: healthy)?|holders?|volume|activity organic|volume organic|trading (?:organic|suspicious)|organic|(?:moving|falling|rising|dropping|dumping|pumping|down|up|drop|fall|rise|move|rally)(?: (?:today|now|in the last (?:hour|24 hours)))?)$/i,'');
  const term = subject.trim().replace(/ (?:healthy|doing|on solana|volume)$/i,'').replace(/^\$/,'');
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]*(?: [\p{L}\p{N}._-]+){0,3}$/u.test(term) || term.length < 2 || term.length > 60 ||
      /\b(?:why|how|what|who|which|where|when|is|do|does|has|did|can|should|buy|sell|me|you|to|of|for|on|and|in|the|this|that|its|it|please|check|risk|liquidity|unknown|holders|volume|portfolio|safe|trending|hello|hi|guardian|thanks|cek|apa|harga|koin|aman)\b/i.test(term)) return null;
  return { ...details, term, solana:/\bon solana\b/i.test(q), global: (market && !/\bon solana\b/i.test(q) || globalNames.test(term)) && !/\b(?:pool|on solana)\b/i.test(q) };
}

function pools(data, wanted) {
  const seen = new Map();
  for (const raw of (Array.isArray(data?.data) ? data.data : []).slice(0, 20)) {
    const id = raw?.relationships?.base_token?.data?.id;
    if (typeof id !== 'string' || !id.startsWith('solana_')) continue;
    const mint = id.slice(7);
    const pair = verifyPool(raw, mint);
    if (!pair || wanted && mint !== wanted) continue;
    const named = Array.isArray(data.included) && data.included.find(t => t?.type === 'token' && t.id === id && t.attributes?.address === mint);
    const a = raw.attributes, dex = safeName(raw.relationships.dex?.data?.id);
    const aliases = [named?.attributes?.name, named?.attributes?.symbol || a.name?.split?.(' / ')[0]].filter(v => typeof v === 'string');
    const row = { ...pair, raw, dex, aliases, name: safeName(named?.attributes?.name), symbol: symbol(named?.attributes?.symbol || a.name?.split?.(' / ')[0]),
      listing: named?.attributes?.coingecko_coin_id, created: Date.parse(a.pool_created_at), reserve: n(a.reserve_in_usd), price: n(a.base_token_price_usd, Number.MIN_VALUE) };
    seen.set(pair.address, seen.has(pair.address) ? null : row);
  }
  return [...seen.values()].filter(Boolean);
}

export function poolMetrics(row, at, window) {
  const a = row.raw.attributes, t = window === '24h' ? 'h24' : 'h1';
  const ageMs = at - row.created;
  const full = Number.isFinite(ageMs) && ageMs >= (window === '24h' ? 24 : 1) * HOUR + 300000;
  const tx = a.transactions?.[t];
  const volume = n(a.volume_usd?.[t]);
  return { full, volume, change: full && volume > 0 ? n(a.price_change_percentage?.[t], -100) : null,
    buys: count(tx?.buys), sells: count(tx?.sells), buyers: count(tx?.buyers), sellers: count(tx?.sellers),
    age: ageMs >= 0 ? ageMs : null };
}

// Concentration of sampled swap value by initiating address. Drop repeated
// signatures entirely, including routed transactions with excluded legs.
export function participation(sample, since, until) {
  const unique = new Map();
  for (const row of sample?.rows || []) {
    if (sample.excludedSignatures.has(row.signature)) continue;
    unique.set(row.signature, unique.has(row.signature) ? null : row);
  }
  const values = new Map();
  let total = 0, trades = 0;
  for (const row of unique.values()) {
    if (!row?.wallet || row.time < since || row.time >= until) continue;
    total += row.volume;
    trades++;
    values.set(row.wallet, (values.get(row.wallet) || 0) + row.volume);
  }
  if (!trades || !Number.isFinite(total)) return null;
  return { trades, wallets: values.size, largest: 100 * (Math.max(...values.values()) / total) };
}

function profile(data, mint) {
  const a = data?.attributes;
  if (data?.type !== 'token' || data.id !== 'solana_' + mint || a?.address !== mint) return null;
  return { top: n(a.holders?.distribution_percentage?.top_10, 0, 100), holders: count(a.holders?.count),
    updated: Date.parse(a.holders?.last_updated), dev: n(a.developer_holding_percentage, 0, 100),
    mint: authority(a.mint_authority), freeze: authority(a.freeze_authority) };
}

const include = '?' + INCLUDE;
const search = term => GT + '/search/pools?query=' + encodeURIComponent(term) + '&network=solana&' + INCLUDE;
const narrow = ({ intent, size, window }) => ({ intent, size, window });
const choice = (r, q, pin = false) => ({
  label: r.symbol || r.name || 'Solana token', name: r.name, listing: coinId.test(r.listing || '') ? r.listing : null,
  pool: r.address, mint: r.mint, dex: r.dex, reserve: r.reserve, created: r.created,
  plan: { ...narrow(q), address: pin ? r.address : r.mint, kind: pin ? 'pool' : 'mint', expected: r.mint, ...(pin ? { other:r.other } : {}) }
});

export function createSession({ read = client(), now = Date.now } = {}) {
  let state = {};
  const observations = new Map();
  function reset() { state = {}; observations.clear(); }
  function interpret(q, binding) {
    if (now() - state.at > 15 * 60000) state = {};
    let parsed = plan(q, state);
    if (parsed) {
      const lang = binding?.lang || (binding?.q ? state.lang : language(q,state.lang)) || 'en';
      parsed = { ...parsed, lang };
      if (parsed.address && parsed.kind === 'mint') {
        const selected = state.choices?.find(c=>c.mint === parsed.address);
        if (selected) parsed = { ...selected.plan, lang };
      }
    }
    if (parsed?.kind === 'pool' && binding?.expected && binding?.other) {
      return { ...parsed, expected:binding.expected, other:binding.other };
    }
    if (parsed?.address && parsed.address === state.focus?.address && parsed.kind === 'pool') return { ...state.focus, ...parsed };
    return parsed;
  }

  // The existing Guardian service exposes its Gemini reader in two response
  // shapes. It may resolve a single listing even when other Solana mints
  // share that name. Always search the market before accepting an identity.
  async function understand(text, local, askModel) {
    if (!askModel || local?.pending || local?.error || local?.list || local?.next || local?.id ||
        local?.address || /\b(?:deep research|compare|vs|versus|backtest|wallet|practice|portfolio|strategy|7d|30d|what did you|what is guardian)\b/i.test(text)) return local;
    // Resolve open-ended references against the verified mint, never against
    // a name guessed from a prior turn. Explicit new subjects stay independent.
    const anchor = !local && state.focus?.kind === 'pool' && !/[$#]|\b[A-Z]{2,}\b/.test(text) &&
      /\b(?:its|it|this (?:one|pool|token)|token ini|koin ini|pool ini|pemiliknya|pemegangnya)\b/i.test(text) ? state.focus.expected : null;
    const reply = await askModel(anchor ? text+' ('+anchor+')' : text).catch(() => null);
    const fromModel = reply?.plan?.reader === 'model' || reply?.receipt?.reader === 'model';
    if (!fromModel) return local;
    const intent = ({risk:'risk', movement:'move', entry:'risk', overview:'overview', price:'overview', exit:'exit'})[reply.plan?.intent || reply.intent];
    if (!intent || typeof intent !== 'string') return local;
    if (anchor && reply.receipt?.entities?.length === 1 && reply.receipt.entities[0].mint === anchor) {
      return { ...state.focus, modelRead:true, lang:language(text,state.lang), intent, size:null, window:state.window };
    }
    const literal = value => typeof value === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,59}$/u.test(value)
      && (' '+key(text).replace(/[^\p{L}\p{N}._-]+/gu,' ')+' ').includes(' '+key(value)+' ');
    const entity = reply.receipt?.entities?.length === 1 ? reply.receipt.entities[0] : null;
    const subject = reply.plan?.subjects?.length === 1 ? reply.plan.subjects[0] : null;
    const term = [subject,entity?.name,entity?.id].find(literal);
    const lang = language(text,state.lang);
    // Only accept a literal user mention, never a model-created mint or URL.
    // Keep the user's size, explicit scope and narrower pool-specific question.
    if (local?.term) {
      const matched = term && key(term) !== key(local.term) &&
        key(local.term).split(/\s+/).includes(key(term)) && key(term).length >= 2;
      return { ...local, term:matched ? term : local.term, modelRead:true,
        hint:addr(entity?.mint) ? entity.mint : null,
        intent:local.intent === 'overview' && intent !== 'exit' ? intent : local.intent };
    }
    if (term && !/\b(?:7d|30d|7 days|30 days|7 hari|30 hari)\b/i.test(text)) {
      return { term, lang, modelRead:true, intent, size:null, window:/\b(?:24h|24 jam|today|hari ini)\b/i.test(text)?'24h':'1h',
        global:globalNames.test(term) && !/\bsolana\b/i.test(text), solana:/\bsolana\b/i.test(text) };
    }
    if (entity && addr(entity.mint) && !/\b(?:7d|30d)\b/i.test(text)) {
      // Discover the literal ticker via the provider. If it doesn't appear in
      // the original question, ask for clarification instead of assuming it.
      const found = await read(SOL + '/tokens/' + entity.mint + '/pools' + include);
      if (!found.error) {
        const alias = pools(found.body,entity.mint).flatMap(row=>row.aliases).find(literal);
        if (alias) return { term:alias, intent, lang, modelRead:true, size:null, window:'1h', solana:true };
      }
    }
    return local;
  }

  async function market(q) {
    let id = q.id, name = id, ticker = null;
    if (!id) {
      const result = await read(CG + '/search?query=' + encodeURIComponent(q.term), 300000);
      if (result.error) return result;
      const list = result.body?.coins;
      if (!Array.isArray(list)) return problem('CoinGecko search returned an unreadable list.');
      const valid = list.filter(r => typeof r?.id === 'string' && coinId.test(r.id));
      const named = valid.filter(r => key(r.name) === key(q.term));
      const exact = named.length ? named : valid.filter(r => [r.id, r.symbol].some(v => key(v) === key(q.term)));
      if (!exact.length) return problem(missing);
      if (exact.length > 1) return { choices: exact.slice(0,5).map(c => ({ label: symbol(c.symbol), name: safeName(c.name), id:c.id,
        plan: { ...narrow(q), id:c.id } })), at: result.at, cached: result.cached, global:true };
      id = exact[0].id;
      name = safeName(exact[0].name);
      ticker = symbol(exact[0].symbol);
    }
    if (!coinId.test(id)) return problem(missing);
    const benchmark = id === 'bitcoin' ? 'ethereum' : 'bitcoin';
    const quote = await read(CG + '/simple/price?ids=' + id + ',' + benchmark +
      '&vs_currencies=usd&include_24hr_vol=true&include_market_cap=true&include_24hr_change=true&include_last_updated_at=true');
    if (quote.error) return quote;
    const row = quote.body?.[id], ref = quote.body?.[benchmark];
    const updated = n(row?.last_updated_at,1) * 1000;
    const current = stamp => stamp > 0 && stamp <= quote.at + 60000 && quote.at - stamp < 15 * 60000;
    const change = n(row?.usd_24h_change, -100), other = n(ref?.usd_24h_change, -100);
    const price = n(row?.usd, Number.MIN_VALUE);
    if (price === null) return problem('CoinGecko returned no USD price for this exact listing.');
    return { id, name, ticker, price, change, cap: n(row.usd_market_cap), volume: n(row.usd_24h_vol), updated,
      benchmark, other, current: current(updated), comparable: change !== null && other !== null && current(updated)
        && current(ref?.last_updated_at * 1000) && Math.abs(updated - ref.last_updated_at * 1000) <= 120000,
      at: quote.at, cached: quote.cached, intent:q.intent, focus:{ id } };
  }

  async function research(q, recent, discovery) {
    if (q.error) return q;
    if (q.list) {
      const result = await read(SOL + '/' + q.list + '_pools' + include);
      if (result.error) return result;
      const rows = pools(result.body).filter(r => q.list !== 'new' || r.created <= result.at && result.at - r.created <= 24 * HOUR);
      if (q.list === 'new') rows.sort((a,b) => b.created - a.created);
      if (!rows.length) return problem('No verifiable Solana pairs in this response. Check Radar for saved observations.');
      return { provider:result.provider, undated:result.undated, list:q.list, at:result.at, cached:result.cached, choices: rows.slice(0,5).map(r => choice(r,{ intent:'overview',window:'1h' },true)) };
    }
    if (q.id || q.global) return market(q);
    let mint = q.expected, pinned = null, result, rows;
    if (q.term || q.kind === 'either') {
      result = await read(search(q.term || q.address));
      if (result.error) return result;
      if (!Array.isArray(result.body?.data)) return problem('Pool search returned an unreadable list.');
      rows = pools(result.body);
      if (q.term) {
        const exact = new Map();
        for (const r of rows) {
          if (!r.aliases.some(v => key(v) === key(q.term))) continue;
          if (!exact.has(r.mint) || r.reserve > exact.get(r.mint).reserve) exact.set(r.mint,r);
        }
        if (!exact.size) return !q.solana ? market(q) : problem(missing);
        if (exact.size > 1) return { discovery:{rows,result}, provider:result.provider, undated:result.undated, choices:[...exact.values()].slice(0,5).map(r => choice(r,q)), at:result.at, cached:result.cached };
        mint = [...exact.keys()][0];
      } else {
        pinned = rows.find(r => r.address === q.address);
        mint = pinned?.mint || q.address;
        if (!pinned && !rows.some(r => r.mint === mint)) {
          // Search can omit a new pool. Resolve the exact address before giving up.
          return research({ ...q, kind:'pool', tryMint:true });
        }
      }
    } else if (q.kind === 'pool' && recent && recent.row.address === q.address &&
        recent.row.mint === q.expected && recent.row.other === q.other && now() >= recent.at && now() - recent.at < 60000) {
      // A token-pools result is already a verified read of this pair. Reuse
      // it for one minute even when the next tool uses a pool selector.
      pinned = recent.row;
      rows = [pinned];
      result = { provider:recent.provider, undated:recent.undated, at:recent.at, cached:true };
    } else if (q.kind === 'pool') {
      result = await read(SOL + '/pools/' + q.address + include);
      if (result.absent && q.tryMint) return research({ ...q, kind:'mint' });
      if (result.error) return result;
      rows = pools({ ...result.body, data:[result.body.data] });
      pinned = rows.find(r => r.address === q.address);
      if (!pinned || mint && pinned.mint !== mint) return problem('The exact pool and base mint could not be verified. No other pool was substituted.');
      mint = pinned.mint;
    } else mint = q.address;
    if (!addr(mint)) return problem(invalid);
    if (!pinned && !rows) {
      result = await read(SOL + '/tokens/' + mint + '/pools' + include);
      if (result.error) {
        if (!discovery || now()-discovery.result.at >= 60000 || !discovery.rows.some(r=>r.mint === mint)) return result;
        rows = discovery.rows;
        result = { ...discovery.result, cached:true, fromSearch:true };
      } else rows = pools(result.body, mint);
    }
    const ranked = rows.filter(r => r.mint === mint).sort((a,b) => (b.reserve ?? -1) - (a.reserve ?? -1));
    const row = pinned || ranked[0];
    if (!row || q.expected && mint !== q.expected || q.other && row.other !== q.other)
      return problem('No verified base-token pool for that exact address. Paste a Solana pool or mint.');
    const metrics = poolMetrics(row, result.at, q.window);
    const peers = ranked.filter(r => r.address !== row.address && r.other === row.other);
    const move = buildMovement({ data: [row, ...peers].map(r => r.raw) }, mint, q.window, { now:result.at, cached:result.cached });
    const tradesWanted = ['activity','move','exit','overview'].includes(q.intent);
    const infoWanted = ['risk','overview','monitor'].includes(q.intent);
    const [trades, info] = await Promise.all([
      tradesWanted && read(SOL + '/pools/' + row.address + '/trades'),
      infoWanted && read(SOL + '/tokens/' + mint + '/info', 180000)
    ]);
    const details = infoWanted && profile(info.body?.data,mint);
    const sample = tradesWanted && verifiedTradeSample(trades.body,row,trades.at);
    // The price comparison requires positive reserves. An exact pair with
    // missing reserves still has a verifiable swap direction.
    const pair = { mint, quoteMint:row.other, rows:[row], window:q.window };
    const flow = sample && sampledTradeActivity(trades.body,pair,row.address,{ now:trades.at, cached:trades.cached });
    const participants = sample && participation(sample,trades.at - (q.window === '24h' ? 24 : 1) * HOUR,trades.at);
    const exit = q.intent === 'exit' && sample && buildExitEvidence(q,row,sample,{ now:trades.at, cached:trades.cached });
    const hypothesis = metrics.full && move.rows.length && flow && sellingHypothesis(move,flow);
    const prev = observations.get(row.address);
    const matching = prev && prev.mint === mint && prev.other === row.other;
    const elapsed = matching ? result.at - prev.at : null;
    const waiting = matching && elapsed < 60000;
    const baseline = matching && !waiting && elapsed <= 900000 && !result.cached ? prev : null;
    if (!result.cached && !waiting) {
      observations.set(row.address,{ at:result.at, reserve:row.reserve, price:row.price, mint, other:row.other });
      if (observations.size > 24) observations.delete(observations.keys().next().value);
    }
    return { ...narrow(q), fromSearch:result.fromSearch, provider:result.provider, undated:result.undated, at:result.at, cached:result.cached, row, metrics, move, flow, participants, details, exit, hypothesis, baseline, waiting,
      trades: tradesWanted && { at:trades.at, cached:trades.cached, undated:trades.undated, error:trades.error || (!sample ? 'Swap sample unavailable.' : null) },
      info: infoWanted && { at:info.at, cached:info.cached, undated:info.undated, error:info.error || (!details ? 'Token metadata could not be verified.' : null) },
      focus: { address:row.address, kind:'pool', expected:mint, other:row.other } };
  }

  // The model sees a small numeric summary. The selected tool runs against
  // the existing verified pair, never a model-supplied address.
  function facts(r) {
    const enabled = v => v === 'Enabled' ? true : v === 'Disabled' ? false : null;
    return {
      intent:r.intent, poolAgeMinutes:r.metrics.age === null ? null : Math.floor(r.metrics.age / 60000),
      liquidityUsd:r.row.reserve, priceChangePct:r.metrics.change,
      singleLegTrades:r.participants?.trades ?? null, largestInitiatorPct:r.participants?.largest ?? null,
      top10Pct:r.details?.top ?? null, mintEnabled:enabled(r.details?.mint), freezeEnabled:enabled(r.details?.freeze),
      tradesRead:!!r.trades?.at, infoRead:!!r.details
    };
  }

  async function run(q, select) {
    const previous = state;
    if (q.pending && previous.choices) {
      // A risk or liquidity question before selection narrows the requested
      // analysis, never the identity. Keep the original list and its timestamp.
      for (const c of previous.choices) c.plan = { ...c.plan, ...narrow(q) };
      return { ...previous.listReport, choices:previous.choices, cached:true, lang:q.lang, modelRead:false };
    }
    state = {};
    let selection;
    if (q.next && previous.facts && q.address === previous.focus?.address) {
      const f = previous.facts;
      const tool = select ? await select(f).catch(() => null) : null;
      const ai = ['activity','risk','exit'].includes(tool) && tool !== f.intent;
      const fallback = !f.infoRead && f.intent !== 'risk' ? 'risk' : !f.tradesRead && f.intent !== 'activity' ? 'activity' :
        f.intent !== 'exit' ? 'exit' : 'risk';
      q = { ...q, intent:ai ? tool : fallback, size:null };
      selection = { ai, requested:!!select, tool:q.intent };
    }
    const report = await research(q, previous.recent, previous.discovery);
    report.lang = q.lang || previous.lang || 'en';
    report.modelRead = q.modelRead;
    report.term = q.term;
    if (report.choices && q.hint) {
      for (const c of report.choices) c.catalogMatch = c.mint === q.hint;
    }
    if (selection) report.selection = selection;
    if (report.error && (previous.choices?.some(c => c.plan.address && c.plan.address === q.address) || q.address && q.address === previous.focus?.address)) state = previous;
    else if (!report.error) state = { at:now(), lang:report.lang, focus:report.focus, choices:report.choices, listReport:report.choices && report, discovery:report.discovery, window:report.window,
      recent:report.row && { row:report.row, at:report.at, provider:report.provider, undated:report.undated }, facts:report.row ? facts(report) : null };
    return report;
  }
  return { interpret, understand, run, reset, leave: () => { state = {}; } };
}
