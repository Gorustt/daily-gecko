import { language, client, createSession, gtLink, cgLink } from './evidence.mjs';

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const short = s => s.slice(0,5) + '…' + s.slice(-5);
const date = t => Number.isFinite(t) && t > 0 && t < 8640000000000000 ? new Date(t).toISOString().slice(0,19).replace('T',' ') + ' UTC' : 'Time unavailable';
const num = v => Number.isFinite(v) ? v.toLocaleString('en-US',{ maximumFractionDigits:2 }) : '—';
const usd = (v, exact = false) => !Number.isFinite(v) ? '—' : '$' + (
  v < 1 && v > 0 ? v.toLocaleString('en-US',{ maximumSignificantDigits:5 }) :
  v < 10000 || exact ? num(v) : v.toLocaleString('en-US',{ notation:'compact', maximumFractionDigits:2 }));
const pct = (v, sign = false) => Number.isFinite(v) ? (v > 0 && sign ? '+' : '') + num(v) + '%' : '—';
const age = ms => ms === null ? 'Age unknown' : ms < 60000 ? '<1m' : ms < 3600000 ? Math.floor(ms/60000) + 'm' :
  ms < 86400000 ? Math.floor(ms/3600000) + 'h' : Math.floor(ms/86400000) + 'd';
const link = (url, title) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`;
const binding = row => row?.other ? ' data-expected="' + esc(row.mint || row.expected) + '" data-other="' + esc(row.other) + '"' : '';
const action = (label, question, row) => `<button type="button"${binding(row)} data-q="${esc(question)}" data-ask-label="${esc(label)}">${esc(label)}</button>`;
const section = (label, body) => `<section><h4>${esc(label)}</h4>${body}</section>`;
const stats = list => `<dl class="figures">${list.map(([label,value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
const stamp = r => r.undated ? 'Provider cache · age unknown · accessed ' + date(r.at) : (r.cached ? 'Cached · read ' : 'Retrieved ') + date(r.at);
const note = s => `<p class="caveat">${esc(s)}</p>`;
const heading = (k,t) => `<div class="eyebrow">${esc(k)}</div><h3>${esc(t)}</h3>`;
const follow = items => `<div class="next-actions">${items.join('')}</div>`;
const source = (r,url,title) => `<li>${link(url,title)} · ${esc(stamp(r))}</li>`;
const error = s => `<p class="notice">${esc(s)}</p>`;

function candidates(r) {
  const id = r.lang === 'id';
  const name = r.term ? '“' + r.term + '”' : '';
  const title = !r.list && id ? 'Pilih token ' + name : r.list === 'new' ? 'New Solana pools' : r.list ? 'Trending on Solana' : 'Which asset did you mean?';
  const desc = r.list === 'new' ? 'First page, created within 24h. Pool age can differ from token age.' :
    r.list ? 'GeckoTerminal order. Attention alone says little about safety.' :
    id ? 'Ada beberapa kecocokan. Cocokkan alamat mint dan ID CoinGecko, lalu pilih atau ketik “yang kedua”.' :
    'Multiple exact matches for ' + name + '. Check the mint and CoinGecko ID, then select one or type “the second one”.';
  return heading(r.global ? 'CoinGecko · Listings' : (r.provider || 'GeckoTerminal') + ' · Solana', title) +
    note(desc) + '<div class="asset-options">' + r.choices.map((c,i) => {
      const line = c.id ? 'cg:' + c.id : c.mint;
      const title = [c.label,c.name?.toUpperCase() !== c.label && c.name,c.listing && 'cg:' + c.listing,c.catalogMatch && (id ? 'Cocok dengan katalog' : 'Catalog match')].filter(Boolean).join(' · ');
      const sub = c.pool ? [c.dex, r.list && short(c.pool), Number.isFinite(c.created) && c.created <= r.at && age(r.at - c.created) + ' old',
        c.reserve !== null && usd(c.reserve) + ' liquidity'].filter(Boolean).join(' · ') : '';
      // Serialize a resolved selector instead of a positional index so older buttons
      // remain bound to the original asset even after a new list is shown.
      const q = c.plan;
      const prompt = q.intent === 'exit' ? 'Exit check for ' : ({activity:'Is volume organic for ',move:'Why is it moving ',risk:'Risk check ',liquidity:'Check liquidity for '})[q.intent] || 'Check ';
      const question = c.id ? 'cg:' + c.id : prompt + q.kind + ' ' + q.address + (q.size ? ' $' + q.size : q.window === '24h' ? ' 24h' : '');
      return `<button type="button" data-lang="${id ? 'id' : 'en'}"${binding(q)} data-q="${esc(question)}" data-ask-label="${esc('Check ' + title + ' · ' + (c.pool ? short(q.address) : line))}"><b>${i+1}</b><span><strong>${esc(title)}</strong><small>${esc(sub)}</small><code>${esc(line)}</code></span></button>`;
    }).join('') + '</div>' + note(stamp(r));
}

function market(r) {
  const title = r.ticker ? r.name + ' · ' + r.ticker : 'cg:' + r.id;
  const gap = r.change - r.other;
  const context = r.lang === 'id' ? (r.comparable ? 'Dalam 24 jam, perubahan harga aset ini ' + pct(r.change,true) + ', dibandingkan ' + pct(r.other,true) + ' untuk ' + r.benchmark + '. Selisihnya ' + num(gap) + ' poin persentase.' : 'Data pembanding untuk periode yang sama belum tersedia.') : r.comparable
    ? `Over 24h this listing moved ${pct(r.change,true)} against ${pct(r.other,true)} for ${r.benchmark}. The difference was ${num(gap)} percentage points.`
    : 'A time-aligned 24h benchmark was unavailable.';
  return heading('CoinGecko · Global market',title) +
    (!r.current ? error('Stale or undated quote. Check the provider timestamp before relying on it.') : '') +
    stats([['USD price',usd(r.price,true)],['Change · 24h',pct(r.change,true)],['Volume · 24h',usd(r.volume)],['Market cap',usd(r.cap)]]) +
    `<p>${esc(context)}</p>` + note('Global data cannot establish a catalyst, Solana pool depth or token controls. For those checks, paste the exact Solana mint.') +
    `<p class="source-line">${link(cgLink(r.id),'cg:' + r.id)} · ${link(cgLink(r.benchmark),'Benchmark')} · Updated ${date(r.updated)}</p>` +
    note(stamp(r)) + follow([action('Check again','cg:' + r.id),action('New Solana pools','New Solana pools')]);
}

function liquidity(r) {
  const m = r.metrics, reserve = r.row.reserve;
  const ratio = reserve > 0 && m.volume !== null ? m.volume / reserve : null;
  const turnover = ratio > 0 && ratio < 0.01 ? 'less than 0.01' : num(ratio);
  let line = reserve === 0 ? 'The pool reports zero reserves. Treat exit capacity as unverified.' :
    reserve === null ? 'Pool reserves are unavailable.' :
    m.volume === null ? 'Volume is unavailable, so turnover cannot be checked.' :
    `Reported ${m.full ? r.window : 'short-window'} volume is ${turnover}× current reserves. Turnover measures activity. It cannot establish exit capacity.`;
  if (m.buys !== null && m.sells !== null) {
    line += ` ${num(m.buys)} ${m.buys === 1 ? 'buy' : 'buys'} and ${num(m.sells)} ${m.sells === 1 ? 'sell' : 'sells'}` +
      (m.buyers !== null && m.sellers !== null ? ` from ${num(m.buyers)} buying and ${num(m.sellers)} selling addresses. Addresses can appear on both sides.` : '.');
  }
  return section('Pool activity', `<p>${esc(line)}</p>`);
}

function risk(r) {
  if (!r.info) return '';
  const d = r.details;
  if (!d) return section('Token controls',error(r.info.error));
  const warning = [d.freeze === 'Enabled' && 'Freeze authority can block transfers.', d.mint === 'Enabled' && 'Mint authority can increase supply.'].filter(Boolean);
  return section('Ownership & controls', (warning.length ? error(warning.join(' ')) : '') +
    stats([['Top 10 addresses',pct(d.top)],['Developer',pct(d.dev)],['Mint authority',d.mint],['Freeze authority',d.freeze]]) +
    note((d.holders === null ? 'Holder count unknown' : num(d.holders) + ' holders') + ' · ' +
      (d.updated > 0 && d.updated <= r.info.at ? 'Holder snapshot ' + date(d.updated) : 'Holder timestamp unknown') +
      '. Addresses may include exchanges or pools. Ownership links and LP locks are unverified.'));
}

function flow(r) {
  if (!r.trades) return '';
  if (r.trades.error) return section('Swap sample',error(r.trades.error));
  const f = r.flow, p = r.participants;
  let content = '';
  if (r.exit) {
    const e = r.exit;
    content += `<p>${esc(e.lead)}${e.size ? ' Within ±25% of ' + usd(e.size,true) + '.' : ''}</p>` +
      e.examples.map(x => `<p>${link('https://explorer.solana.com/tx/' + x.signature,usd(x.usd,true) + ' sale')} · ${date(Date.parse(x.at))}</p>`).join('') +
      note(`${e.verified} of ${e.observed} rows verified in the past 24h. Single-leg examples only. Past sales are not executable quotes.`);
  }
  if (f?.status !== 'sample') return section('Swap sample',content + note(f?.lead || 'No verifiable recent swaps.'));
  const share = 100*f.buyUsd/(f.buyUsd+f.sellUsd);
  content += `<div class="flow-label"><span>${usd(f.buyUsd)} bought</span><span>${usd(f.sellUsd)} sold</span></div><div class="balance" aria-hidden="true"><i style="width:${share}%"></i></div>`;
  if (p) content += `<p>One address accounted for ${pct(p.largest)} of value across ${num(p.trades)} single-leg swaps from ${num(p.wallets)} initiating addresses.</p>`;
  if (f.trend?.prior) content += `<p>${esc(f.trend.lead)} Sales went from ${usd(f.trend.prior.sellUsd)} (${pct(f.trend.prior.sellShare)}) to ${usd(f.trend.recent.sellUsd)} (${pct(f.trend.recent.sellShare)}) across successive hours.</p>`;
  else if (f.trend && r.intent === 'move') content += note(f.trend.lead);
  content += note(`${f.count} verified legs in ${r.window} · ${date(f.firstAt)} to ${date(f.lastAt)}. Up to 300 rows. Routing can concentrate flow. This cannot establish wash trading or organic demand.`);
  return section('Observed swaps',content);
}

// Keep the evidence tables and citations in the default product language.
// Respond to Indonesian questions in Indonesian, including bounded caveats.
function indonesian(r) {
  const m = r.metrics, d = r.details, p = r.participants, x = r.row;
  const symbol = x.symbol || short(x.mint);
  const period = r.window === '24h' ? '24 jam' : '1 jam';
  if (r.intent === 'exit') {
    const amount = r.size ? ' di kisaran ±25% dari ' + usd(r.size,true) : '';
    if (!r.exit) return 'Saya belum bisa memverifikasi transaksi jual di pool ini. Kapasitas jualnya belum diketahui.';
    const n = r.exit.examples.length;
    return (n ? 'Ditemukan ' + n + ' contoh penjualan' : 'Belum ditemukan penjualan') + amount +
      ' dalam sampel ' + r.exit.observed + ' baris. Sampel ini tidak menjamin harga eksekusi saat ini.';
  }
  if (r.intent === 'activity') return p ?
    'Satu alamat menyumbang ' + pct(p.largest) + ' dari nilai ' + p.trades + ' swap satu langkah yang diperiksa. Ada ' +
    p.wallets + ' alamat pengirim. Router bisa menggabungkan pengguna, jadi belum bisa dipastikan apakah volume ini organik.' :
    'Belum ada cukup data pengirim untuk menilai apakah volume ini organik. Jumlah transaksi saja tidak cukup.';
  if (r.intent === 'change') {
    const b = r.baseline;
    if (!b) return 'Belum ada dua pembacaan baru yang bisa dibandingkan. Coba lagi setelah satu menit di pool yang sama.';
    if (b.reserve == null || x.reserve == null) return 'Salah satu data likuiditas tidak tersedia. Perubahannya belum bisa dihitung.';
    return 'Likuiditas yang dilaporkan berubah dari ' + usd(b.reserve) + ' menjadi ' + usd(x.reserve) +
      ' sejak ' + date(b.at) + '. Perubahan harga juga bisa mengubah nilai cadangan dalam USD.';
  }
  if (r.intent === 'risk') {
    if (!d) return 'Informasi pemegang dan otoritas token ini belum bisa diverifikasi. Keamanannya belum diketahui.';
    const flag = d.freeze === 'Enabled' ? 'Otoritas pembekuan aktif. Transfer bisa dibatasi.' :
      d.mint === 'Enabled' ? 'Otoritas pencetakan aktif. Pasokan masih bisa bertambah.' :
      d.freeze === 'Disabled' && d.mint === 'Disabled' ? 'Otoritas cetak dan pembekuan dilaporkan nonaktif. Risiko lain tetap ada.' :
      'Status otoritas belum lengkap.';
    return flag + (d.top != null ? ' Sepuluh alamat terbesar memegang ' + pct(d.top) + ' pasokan. Alamat ini bisa termasuk pool atau kustodian.' :
      ' Konsentrasi sepuluh alamat terbesar belum tersedia.');
  }
  if (r.intent === 'liquidity') return x.reserve == null ? 'Belum ada angka cadangan yang bisa diverifikasi untuk pool ini.' :
    'Likuiditas pool ' + symbol + ' dilaporkan ' + usd(x.reserve) +
    (m.volume != null ? ' dengan volume ' + usd(m.volume) + (m.full ? ' dalam ' + period : ' selama jendela parsial') : '') +
    '. Cek contoh penjualan sesuai jumlah yang ingin diuji. Nilai cadangan saja tidak menjamin bisa keluar.';
  if (!m.full) return 'Riwayat pool ' + symbol + ' belum cukup untuk menghitung perubahan ' + period +
    ' penuh. Pantau apakah likuiditas bertahan saat mulai ada penjualan.';
  const move = m.change == null ? 'Perubahan harga belum dapat diverifikasi.' :
    symbol + ' ' + (m.change > 0 ? 'naik ' : m.change < 0 ? 'turun ' : 'berubah ') + pct(Math.abs(m.change)) + ' dalam ' + period + ' di pool ini.';
  const trading = r.flow?.status === 'sample' ? ' Sampel swap menunjukkan pembelian ' + usd(r.flow.buyUsd) + ' dan penjualan ' + usd(r.flow.sellUsd) + '.' : '';
  const why = r.intent === 'move' ? ' Angka tersebut belum membuktikan penyebab pergerakan harga.' :
    x.reserve != null ? ' Likuiditas yang dilaporkan ' + usd(x.reserve) + '.' : '';
  return move + trading + why;
}

export function clarify(text) {
  const id = language(text) === 'id';
  return '<p>' + (id ? 'Token mana yang ingin kamu periksa? Tulis “cek token” diikuti nama atau simbol, atau kirim alamat mint Solana lengkap.' :
    'Which token should I investigate? Enter its name, ticker, or complete Solana mint. You can also start with a newly created pool.') +
    '</p>' + follow([action(id ? 'Pool baru' : 'New pools','New Solana pools'),action('Trending','Trending on Solana')]);
}


function summary(r) {
  if (r.lang === 'id') return indonesian(r);
  const d = r.details, m = r.metrics;
  if (r.intent === 'exit') return r.exit?.lead || 'I couldn’t verify comparable sales in this pool.';
  if (r.intent === 'change') {
    const prev = r.baseline;
    if (r.waiting && !r.cached) return 'Less than a minute since the last read. Wait for a new observation before comparing liquidity.';
    if (!prev) return r.cached ? 'This is a cached read. Recheck after a minute for a new observation.' : 'No earlier comparable read. This sets a baseline for this pool.';
    const delta = (v,b) => v !== null && b > 0 ? pct((v/b-1)*100,true) : 'unavailable';
    return `Since ${date(prev.at)}, reported liquidity changed by ${delta(r.row.reserve,prev.reserve)} and price by ${delta(r.row.price,prev.price)}. Valuation changes can move reserves without LP withdrawals.`;
  }
  if (r.intent === 'activity') return r.participants ?
    `The largest initiator contributed ${pct(r.participants.largest)} of sampled single-leg swap value. Check whether that pattern persists across fresh samples.` :
    'There isn’t enough verified address data to assess repeat activity.';
  if (d?.freeze === 'Enabled' || d?.mint === 'Enabled') return 'Active token controls deserve attention before interpreting this pool’s price.';
  if (r.intent === 'risk') return d?.top != null
    ? `The ten largest addresses hold ${pct(d.top)} of supply. Check who controls them before treating that as insider ownership.`
    : 'Holder concentration is unverified. Missing checks cannot establish safety.';
  if (!m.full) return m.age === null ? 'Pool age is unknown. The price window cannot be verified.' :
    `This pool is ${age(m.age)} old. There isn’t enough history for a reliable ${r.window} comparison.`;
  if (r.intent === 'liquidity') return r.row.reserve !== null ?
    `This pool reports ${usd(r.row.reserve)} in liquidity. Compare past sales near your size before relying on the displayed price.` :
    'This pool did not report liquidity. Exit depth is unknown.';
  if (r.intent === 'monitor') return 'Watch whether reserves and independent participation hold up when sales increase.';
  const move = m.change === null ? 'No verified ' + r.window + ' change.' : `Price moved ${pct(m.change,true)} in ${r.window}.`;
  if (r.hypothesis?.state === 'consistent' || r.hypothesis?.state === 'does-not-support' || r.hypothesis?.state === 'mixed') return r.hypothesis.text;
  return move + ' ' + (r.move.rows.length > 1 ? r.move.lead : 'One pool can’t establish a market-wide cause.');
}

function report(r, radar, bridge) {
  const x = r.row, m = r.metrics;
  const title = x.symbol || short(x.mint);
  const pool = gtLink('pools',x.address), token = gtLink('tokens',x.mint);
  const citations = source(r,pool,'Pool metrics') + (r.trades?.at ? source(r.trades,pool,'Swap sample') : '') +
    (r.details ? source(r.info,token,'Token info') : '') +
    r.move.rows.filter(p => p.address !== x.address).map(p => source(r,gtLink('pools',p.address),p.label || short(p.address))).join('');
  const comparison = r.move.rows.length > 1 ? section('Same pair · ' + r.window, r.move.rows.map(p =>
    `<div class="venue">${link(gtLink('pools',p.address),p.label || short(p.address))}<span>${usd(p.liquidity)} liquidity</span><strong>${p.status === 'ok' ? pct(p.change,true) : 'Incomplete'}</strong></div>`).join('')) : '';
  const check = radar?.mint === x.mint && radar.raw?.pool === x.address && Number.isFinite(Date.parse(radar.at)) ?
    section('Saved Radar check', `<p>${esc(radar.why)} · ${date(Date.parse(radar.at))}</p><button class="lnk" data-tok="${x.mint}">Inspect locked rules &amp; evidence →</button>`) : '';
  const actions = [
    ['risk','Holder risks','Risk check for pool '], ['activity','Is volume organic?','Is volume organic for pool '],
    ['exit','Check a $500 sale','Exit check for pool '], ['change','What changed?','What changed for pool ']
  ].filter(([intent]) => intent !== r.intent).map(([intent,label,prefix]) => action(label,prefix + x.address + (intent === 'exit' ? ' $500' : ''), x));
  actions.unshift(action('Choose the next check','Choose the next check'));
  if (bridge) actions.push(`<button type="button" data-deep="${x.mint}" data-sym="${esc(title)}">Deep research</button>`);
  const watch = r.lang === 'id' ? (!m.full ? 'Tunggu sampai riwayat pool mencakup satu periode penuh. Pantau likuiditas saat mulai ada penjualan.' :
    r.intent === 'risk' ? 'Periksa ulang konsentrasi pemegang dan otoritas saat data diperbarui.' :
    'Bandingkan nilai penjualan dengan likuiditas terbaru di pool yang sama. Perubahan nilai USD saja tidak membuktikan penarikan likuiditas.') : !m.full ? 'Recheck after the pool has a full ' + r.window + ' of trading. Watch for sellers and sustained liquidity.' :
    r.intent === 'risk' ? 'Recheck authority status and the top-ten share after the next holder update.' :
    'Recheck this pool’s reserves alongside sell value. A lower USD reserve alone does not prove liquidity removal.';
  const blocks = { risk:risk(r), flow:flow(r), liquidity:liquidity(r), comparison };
  const order = r.intent === 'risk' ? ['risk','liquidity'] : ['activity','exit','move'].includes(r.intent) ?
    ['flow','comparison','liquidity'] : ['liquidity','flow','risk','comparison'];
  return heading('Solana · ' + (x.dex || 'Pool') + ' · ' + age(m.age),title) +
    `<p class="source-line">${link(token,'Mint ' + short(x.mint))} · ${link(pool,'Pool ' + short(x.address))} · ${stamp(r)}</p>` +
    (r.fromSearch ? note(r.lang === 'id' ? 'Detail terbaru belum tersedia. Angka pool berasal dari hasil pencarian tadi.' : 'The detailed read failed. These pool figures are from the recent search.') : '') +
    `<p class="conclusion">${esc(summary(r))}</p>` +
    stats([['Base price',usd(x.price,true)],['Liquidity',usd(x.reserve)],['Volume · ' + (m.full ? r.window : 'partial'),usd(m.volume)],['Move · ' + r.window,pct(m.change,true)]]) +
    order.map(k => blocks[k]).join('') + check + section(r.lang === 'id' ? 'Pantau selanjutnya' : 'Monitor next',`<p>${esc(watch)}</p>`) +
    `<details class="receipts"><summary>Sources &amp; full addresses</summary>
    <p>${esc(r.provider)} · Solana</p><ul>${citations}</ul>
    <p>Base mint <code>${x.mint}</code></p><p>Quote mint <code>${x.other}</code></p><p>Pool <code>${x.address}</code></p>
    ${note('Times indicate retrieval unless marked as an observation. Links open changing markets. Dashes mean unavailable. A pool sample cannot establish a catalyst or predict returns.')}</details>` +
    follow(actions);
}

export function render(r, by = {}, bridge = false) {
  const route = r.selection;
  const model = r.modelRead ? note(r.lang === 'id' ? 'Gemini menafsirkan pertanyaan ini. Identitas diperiksa dengan data pasar.' : 'Gemini interpreted your question. Identities are checked against market data.') : '';
  const selected = route ? note((route.ai ? 'AI selected' : route.requested ? 'AI unavailable. Guardian selected' : 'Guardian selected') + ' a follow-up on ' +
    ({ risk:'token controls', activity:'trader concentration', exit:'observed sales' })[route.tool] + ' for this exact pool.') : '';
  if (r.error && r.lang === 'id') {
    const reason = /rate limit/i.test(r.error) ? 'Batas permintaan penyedia tercapai. Coba lagi dalam satu menit.' :
      /exact match|no verified base/i.test(r.error) ? 'Tidak ada kecocokan persis. Periksa ejaan atau kirim alamat mint Solana lengkap.' :
      /address|32-byte/i.test(r.error) ? 'Alamat Solana belum valid. Kirim alamat mint atau pool secara lengkap.' :
      'Saya belum bisa memverifikasi data ini. Coba lagi sebentar, atau pilih token lain.';
    return '<article class="research">' + model + error(reason) + note(r.error) + '</article>';
  }
  if (r.error) return `<article class="research">${model}${selected}${heading('Research paused','No conclusion')}${error(r.error)}${follow([action('New pools','New Solana pools'),action('Bitcoin market','Check Bitcoin')])}</article>`;
  return `<article class="research">${model}${selected}${r.choices ? candidates(r) : r.id ? market(r) : report(r,by[r.row.mint],bridge)}</article>`;
}

if (typeof window !== 'undefined') {
  let api = '', preview = false;
  const read = client(fetch, Date.now, 8500, url => preview && url.includes('/search/pools?') && !/^[A-Za-z0-9 _.-]{2,32}$/.test(new URL(url).searchParams.get('query')) ? '' : api);
  window.GuardianDesk = { ...createSession({ read }), render, clarify, useBridge(url, isPreview) { api = url; preview = isPreview; } };
}
