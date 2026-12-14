'use strict'
const $=s=>document.querySelector(s)
const esc=x=>String(x??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const svg=body=>`<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`
const arrow=svg('<path d="M4 12h16m-6-6 6 6-6 6"/>')
const icons={
 radar:svg('<circle cx="12" cy="12" r="9"/><path d="M17 12a5 5 0 1 1-5-5m0 5 7-7"/><circle cx="12" cy="12" r="1"/>'),
 changes:svg('<path d="M3 7h17l-4-4M21 17H4l4 4"/>'),
 discovery:svg('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>'),
 global:svg('<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20M4 6.5h16M4 17.5h16"/>'),
 bitcoin:'<b class="btc">₿</b>',
 ethereum:'<b class="eth"><svg viewBox="0 0 24 24" stroke="none"><path fill="white" d="M12 1 5 12l7 4 7-4ZM5 13.5l7 9 7-9-7 4Z"/><path fill="#c8d2ff" d="M12 1v15l7-4Zm0 16.5v5l7-9Z"/></svg></b>',
 solana:'<b class="sol"><svg viewBox="0 0 24 24" stroke="none"><path fill="#30efbd" d="M6 4h16l-4 4H2z"/><path fill="#59b4ef" d="M2 10h16l4 4H6Z"/><path fill="#c281ff" d="M6 16h16l-4 4H2Z"/></svg></b>'
}
const day=(t,full=false)=>new Date(t).toLocaleDateString('en-US',{timeZone:'UTC',month:full?'long':'short',day:'numeric',...(full?{year:'numeric',weekday:'long'}:{})})
const clock=t=>new Date(t).toISOString().slice(11,16)+' UTC'
const when=t=>t?day(t)+' · '+clock(t):'Unknown'
const number=x=>x==null?'—':x.toLocaleString('en-US',{maximumFractionDigits:2})
const usd=x=>x==null?'—':'$'+(x>=1e3?x.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2}):x>0&&x<.01?x.toPrecision(3):number(x))
const price=x=>x>=1?'$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):usd(x)
const signed=(x,s='%')=>x==null?'—':(x>0?'+':x<0?'−':'')+Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+s
const color=x=>x>0?'up':x<0?'down':''
const delta=(x,s)=>`<strong class="${color(x)}">${signed(x,s)}</strong>`
const external=(url,label)=>`<a class="ext" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} <span class="ne" aria-hidden="true">→</span></a>`
const cg='https://www.coingecko.com/en/',gt='https://www.geckoterminal.com/solana/pools/'
const explain=(k,v)=>`<div class="fact"><span>${k}</span><b>${v}</b></div>`
const code=t=>t.slice(0,4)+'…'+t.slice(-4)
const field=(label,value)=>`<div class="label">${label}</div><div class="address">${esc(value)}</div>`
const section=(id,label,link=true)=>`<div class="section"><h2>${icons[id]}${label}</h2>${link?`<a href="#${id}">View all ${arrow}</a>`:''}</div>`
const pageTitle=(id,name,line)=>`<div class="intro"><span class="label">${icons[id]} Daily Gecko / ${day(data.global.at)} UTC</span><h1>${name}</h1><p>${line}</p><a class="credit" href="https://www.coingecko.com/en/" target="_blank" rel="noopener">Data provided by CoinGecko</a></div>`
const switches=(key,options)=>`<div class="tabs">${options.map(([id,label])=>`<button data-filter="${key}" data-value="${id}" aria-pressed="${filter[key]===id}">${label}</button>`).join('')}</div>`
const filter={radar:'change',pools:'fresh',change:'reserve',base:'morning'}
let data, offline=false, finding=''
const coin=id=>data.coins.rows.find(x=>x.id===id)
const catBase=r=>data.baseCategories?.rows.find(b=>b.id===r.id&&b.at<r.at)
function spark(c,big=false){
 const a=c.line
 if(!a||a.length<2)return ''
 const min=Math.min(...a),max=Math.max(...a),w=big?460:112,h=big?126:52
 const points=a.map((v,i)=>[i*w/(a.length-1),h-3-(v-min)/(max-min||1)*(h-6)].map(p=>p.toFixed(1)).join(',')).join(' ')
 const id=c.id+(big?'big':'small')
 return `<svg class="line ${color(c.change)}" role="img" aria-label="${esc(c.name)} seven-day price history in USD, low ${price(min)}, high ${price(max)}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
 <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
 <polygon points="0,${h} ${points} ${w},${h}" fill="url(#${id})"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="${big?2:1.5}" vector-effect="non-scaling-stroke"/></svg>`
}
function ticker(){
 const g=data.global
 return `<div class="ticker">${[{id:'global',name:'Market Cap',change:g.change},...['bitcoin','ethereum','solana'].map(coin)].map(c=>`<button data-open="${c.id==='global'?'brief':'coin:'+c.id}">
 <span class="asset">${icons[c.id]}${c.name} <small>${c.ticker||''}</small></span>
 <b class="quote">${c.price?price(c.price):usd(g.cap)}</b>
 <span class="pct">${delta(c.change)} <small>24h</small></span>${spark(c)}${c.line?.length?'<small class="range">7d</small>':''}</button>`).join('')}</div>`
}
function hero(){
 const {global:g}=data,sol=coin('solana'),btc=coin('bitcoin'),eth=coin('ethereum')
 const title=g.change<0?(sol.change>0?'Solana rises as the wider market falls.':btc.change>0?'Bitcoin bucks a broader market slide.':'Crypto slides as market cap retreats.'):
 g.change>0?(sol.change>g.change?'Solana outpaces a rising market.':sol.change<0?'Solana slips as the market climbs.':'Crypto gains ground across the market.'):'A closer look at the crypto market.'
 const move=c=>c.change==null?'has no 24h reading':c.change===0?'is flat':(c.change<0?'is down ':'is up ')+Math.abs(c.change).toFixed(2)+'%'
 return `<div class="hero"><div><div class="date label"><span>Daily Brief</span> ${day(g.at,true)}</div>
 <h1>${title}</h1><p>Global market cap ${move(g)} over 24 hours at ${usd(g.cap)}. Bitcoin ${move(btc)}, Ethereum ${move(eth)}, and Solana ${move(sol)}.</p>
 <div class="actions"><button class="primary" data-open="brief">Read full brief ${arrow}</button><a class="source" href="https://www.coingecko.com/en/" target="_blank" rel="noopener">Data provided by <b>CoinGecko</b> <span class="ne" aria-hidden="true">→</span></a></div></div>
 <img src="assets/gecko.webp" alt="Engraved gecko against a chartreuse globe"></div>${ticker()}
 <div class="split"><section>${section('radar','Narrative Radar')}${radar(true)}</section><section>${section('changes','What Changed?')}${highlights()}</section></div>
 <section class="below">${section('discovery','Early Discovery')}${discovery(true)}</section>`
}
function brief(){
 const {global:g,activity:a}=data
 const coins=data.coins.rows.filter(c=>c.change!=null).sort((a,b)=>b.change-a.change)
 const top=data.categories.rows[0]
 return story('Daily Brief · '+day(g.at,true),'The market in focus',`<p>Global crypto market cap stands at ${usd(g.cap)} (${delta(g.change)} in 24h), with ${usd(g.volume)} traded. ${g.btc==null?'':`Bitcoin accounts for ${number(g.btc)}% of capitalization.`}</p>
 <h3>Inside the large caps</h3>
 ${['bitcoin','ethereum','solana'].map(coin).map(c=>explain(c.name+' · '+price(c.price),delta(c.change))).join('')}
 <p>Of ${coins.length} assets with 24h returns in CoinGecko’s top 100, ${coins.filter(c=>c.change>0).length} rose and ${coins.filter(c=>c.change<0).length} fell. Here are the highest and lowest returns.</p>
 ${[...coins.slice(0,2),...coins.slice(-2)].map(c=>explain(external(cg+'coins/'+c.id,c.name),delta(c.change))).join('')}
 <h3>Sector watch</h3><p>${top.name} leads the ${data.categories.rows.length} tracked categories at ${delta(top.change)} in market cap, with ${usd(top.volume)} traded. Supply changes and index membership can move category totals independently of prices.</p>
 <h3>On Solana</h3><p>Across ${number(a.cycles)} collection cycles, the radar recorded ${number(a.pools)} distinct pools and tracked ${number(a.tokens)} distinct tokens in detail. This sample runs from ${when(a.from)} to ${when(a.at)}.</p>
 <div class="note">Global · ${when(g.at)}<br>Markets · ${when(data.coins.at)}<br>Categories · ${when(top.at)}</div>${external(cg,'CoinGecko Markets')} · <a class="ext" href="#discovery">Explore Solana →</a>`)
}
const motifs=['<path d="M3 20h18M5 17V9m5 8V9m4 8V9m5 8V9M2 6l10-4 10 4z"/>','<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>','<path d="M12 3v18M3 12h18M5 5l14 14M5 19 19 5"/><circle cx="12" cy="12" r="6"/>','<path d="M3 20V9l9-6 9 6v11ZM8 20V9h8v11"/>','<ellipse cx="12" cy="6" rx="9" ry="4"/><path d="M3 6v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0"/>']
function radar(short=false){
 const rows=[...data.categories.rows]
 if(!short&&filter.radar==='volume')rows.sort((a,b)=>b.volume-a.volume)
 if(!short&&filter.radar==='weak')rows.reverse()
 return `${short?'':switches('radar',[['change','Top momentum'],['weak','Weakest'],['volume','Most traded']])}
 <div class="table ${short?'mini':''} radar"><div class="tr label"><span>Narrative</span><span>24h volume</span><span>24h cap Δ</span>${short?'':'<span>Leading tokens</span>'}<span></span></div>
 ${rows.slice(0,short?5:rows.length).map((c,i)=>`<button class="tr" data-open="category:${c.id}"><span class="token"><i class="mark m${i%5}">${svg(motifs[i%5])}</i>${c.name}</span>
 <span>${usd(c.volume)}</span><span class="bar"><i><b style="width:${100*Math.abs(c.change)/Math.max(...rows.map(r=>Math.abs(r.change)),.01)}%" class="${color(c.change)}"></b></i>${delta(c.change)}</span>
 ${short?'':`<span class="leaders">${c.leaders.map(leader).join(' · ')||'—'}</span>`}<span><span class="ne" aria-hidden="true">→</span></span></button>`).join('')}</div>`
}
function leader(id){return esc(coin(id)?.ticker||id.replaceAll('-',' '))}
function category(c){
 const b=catBase(c)
 return story('Narrative Radar · '+when(c.at),c.name,`<p>Ranked ${data.categories.rows.indexOf(c)+1} of ${data.categories.rows.length} tracked sectors by rolling 24h market cap change.</p>
 ${explain('24h cap change',delta(c.change))}${explain('Market cap',usd(c.cap))}${explain('Trading volume · 24h',usd(c.volume))}
 ${b?`<p>The rolling rate moved from ${signed(b.change)} at ${when(b.at)} to ${signed(c.change)}, a shift of ${delta(c.change-b.change,' pp')}.</p>`:''}
 <h3>Leading tokens</h3>${c.leaders.map(id=>explain(external(cg+'coins/'+id,coin(id)?.name||leader(id)),coin(id)?delta(coin(id).change):'—')).join('')||'No leaders reported.'}
 <p class="note">CoinGecko’s top three by capitalization. Token price changes cover 24h where available in the top 100. Categories overlap. Reclassification and supply can affect market cap, so a jump alone cannot establish buying pressure or inflows.</p>${external(cg+'categories/'+c.id,'View on CoinGecko')}`)
}

const age=p=>{const m=(p.at-p.created)/60000;return m<1?'<1m':m<60?Math.floor(m)+'m':m<1440?Math.floor(m/60)+'h '+Math.floor(m%60)+'m':Math.floor(m/1440)+'d'}
const pace=p=>p.pace==null?'—':number(p.pace)+'×'
const authority=x=>x==null?'Unknown':x?'Active':'Disabled'
const share=x=>x==null?'Unknown':number(x)+'%'
function pools(){
 const all=[...data.trend.rows,...data.pools.rows,...data.multi.rows].sort((a,b)=>a.at-b.at)
 return [...new Map(all.map(x=>[x.pool,x])).values()]
}
function discovery(short=false){
 const mode=short?'fresh':filter.pools
 let items=pools()
 if(mode==='trend')items=items.filter(p=>data.trend.rows.some(x=>x.pool===p.pool)).sort((a,b)=>(b.pace??-1)-(a.pace??-1))
 else if(mode==='recent')items=items.filter(p=>data.pools.rows.some(x=>x.pool===p.pool)).sort((a,b)=>b.created-a.created)
 else items=items.filter(p=>p.at-p.created<86400000).sort((a,b)=>(b.reserve??-1)-(a.reserve??-1)||b.volume-a.volume)
 return `${short?'':switches('pools',[['fresh','Under 24h'],['recent','Newest pools'],['trend','Trending']])}
 <p class="note">${mode==='trend'?'GeckoTerminal trending pools ranked by 5m volume pace, all ages.':mode==='recent'?'GeckoTerminal’s new pools, most recent first.':'Solana pools under 24h old at observation, ranked by reported liquidity.'} Age and activity reflect the read time. ${short?'':'Pace compares the latest 5m volume with the 5m average over the preceding 10 minutes. Dashes indicate missing data or insufficient history.'}</p>
 <div class="table pools"><div class="tr label"><span>Pair · mint</span><span>Age</span><span>Liquidity</span><span>1h volume</span><span>5m pace</span><span>Buys / sells · 1h</span><span></span></div>
 ${items.slice(0,short?4:items.length).map(p=>`<button class="tr" data-open="pool:${p.pool}"><span><b>${esc(p.pair)}</b><small>${code(p.mint)}</small></span><span>${esc(age(p))}</span><span>${usd(p.reserve)}</span><span>${usd(p.volume)}</span><strong class="${p.pace>1?'up':''}">${pace(p)}</strong><span>${number(p.buys)} / ${number(p.sells)}</span><span><span class="ne" aria-hidden="true">→</span></span></button>`).join('')||'<p>No matching pools in this observation.</p>'}</div>`
}
function identity(p){
 return field('Mint',p.mint)+field('Pool',p.pool)+external(gt+p.pool,'Inspect on GeckoTerminal')
}
function poolDetail(p){
 const r=data.radar.rows.find(r=>r.mint===p.mint)
 return story('Solana · '+when(p.at),esc(p.pair),`<p>${esc(p.dex)} · Created ${when(p.created)}. ${esc(age(p))} old when observed.</p>
 ${explain('Base price',price(p.price))}${explain('Pool liquidity',usd(p.reserve))}${explain('Rolling 1h volume',usd(p.volume))}${explain('1h buys / sells',number(p.buys)+' / '+number(p.sells))}
 ${explain('Last 5m / previous 5m average',usd(p.v)+' / '+usd(p.before))}
 <p>${p.pace==null?'No reliable volume comparison yet. The pool needs a full 15 minutes and a nonzero earlier window.':`Trading ran at <b>${pace(p)}</b> the previous 10 minutes’ average pace. ${p.pace>1?'Volume picked up.':p.pace<1?'Volume slowed.':''} Trade counts alone cannot establish organic demand.`} ${p.at-p.created<3600000?'The 1h totals only cover this pool’s lifetime.':''}</p>
 <h3>Risk indicators</h3>
 ${explain('Top 10 holders',share(r?.top))}${explain('Developer holdings',share(r?.dev))}${explain('Mint authority',authority(r?.issue))}${explain('Freeze authority',authority(r?.freeze))}
 <p class="note">${r?.infoAt?'Mint metadata · '+when(r.infoAt):'No matching mint metadata available.'} ${!p.reserve?'Liquidity is absent or zero. Exit depth is unverified.':'Reported reserves do not guarantee exit depth.'} ${r?.issue?'Active mint authority can increase supply.':''} ${r?.freeze?'Active freeze authority can restrict transfers.':''} Unknown fields give no safety assurance.</p>${identity(p)}`)
}
const metrics={reserve:'Liquidity',price:'Price',volume:'24h volume',top:'Top 10 share',category:'Narratives',fresh:'New arrivals'}
const measured=(x,k)=>k==='top'?share(x):k==='category'?signed(x):k==='price'?price(x):usd(x)
function comparisons(k,base='morning'){
 const older=data[base].rows
 if(k==='category')return data.categories.rows.flatMap(c=>{
  const b=catBase(c)
  return b?[{k,c,b,value:c.change,prev:b.change,d:c.change-b.change}]:[]
 }).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))
 return data.radar.rows.flatMap(c=>{
  const b=older.find(x=>x.pool===c.pool&&x.mint===c.mint)
  if(k==='fresh')return !older.some(x=>x.mint===c.mint)&&c.at>data[base].at?[{k,c,value:c.reserve}]:[]
  if(!b||b.at>=c.at||c[k]==null||b[k]==null)return []
  if(k==='top'?!(b.infoAt&&c.infoAt>b.infoAt):b[k]<=0)return []
  return [{k,c,b,value:c[k],prev:b[k],d:k==='top'?c[k]-b[k]:100*(c[k]/b[k]-1)}]
 }).sort((a,b)=>k==='fresh'?b.value-a.value:Math.abs(b.value-b.prev)-Math.abs(a.value-a.prev))
}
const unit=k=>['category','top'].includes(k)?' pp':'%'
const action=(r,base)=>`change:${r.k}:${r.c.pool||r.c.id}:${base}`
function highlights(){
 const seen=new Set()
 return `<div class="stories">${['reserve','volume','category','top'].map(k=>{
  const r=comparisons(k).find(x=>!seen.has(x.c.pool)&&Math.abs(x.d)>=.005)
  if(!r)return ''
  if(r.c.pool)seen.add(r.c.pool)
  return `<button data-open="${action(r,'morning')}"><i class="slope ${color(r.d)}">${svg(r.d>0?'<path d="M2 17 9 10l4 4 9-10M15 4h7v7"/>':'<path d="M2 7l7 7 4-4 9 10M15 20h7v-7"/>')}</i>
  <span><b>${esc(r.c.name)}</b> ${k==='category'?'cap momentum':metrics[k].toLowerCase()}<small>${measured(r.prev,k)} → ${measured(r.value,k)}</small></span>${delta(r.d,unit(k))}</button>`
 }).join('')}</div><a class="compare" href="#changes">Compare snapshots ${arrow}</a>`
}
function insight(rows,k){
 if(!rows.length||!['reserve','price','volume'].includes(k))return ''
 const r=rows[0],{c,b}=r
 const test=k==='reserve'?'price':'reserve'
 const diff=c[test]!=null && b[test]>0?100*(c[test]/b[test]-1):null
 const down=rows.filter(x=>x.d<0).length,up=rows.filter(x=>x.d>0).length
 const verb=r.d>0?'rose':r.d<0?'fell':'was unchanged'
 return `<div class="finding"><div class="label">Across ${rows.length} matched pools</div>
 <p>${metrics[k]} rose in ${up} and fell in ${down}. The largest dollar change was in <b>${esc(c.name)}</b>, where ${metrics[k].toLowerCase()} ${verb}${r.d?' '+Math.abs(r.d).toLocaleString('en-US',{maximumFractionDigits:2})+'%':''}${diff==null?'':` while ${metrics[test].toLowerCase()} moved ${signed(diff)}`}.</p></div>`
}
function changes(){
 const {change:k,base}=filter,cat=k==='category',fresh=k==='fresh',rows=comparisons(k,base)
 const info={top:'Top 10 holder share in percentage points (pp). Only refreshed metadata counts. A larger share means higher concentration.',category:'Shift in rolling 24h category cap growth, in percentage points (pp).',volume:'Two readings of rolling 24h turnover. Overlapping windows do not measure interval volume.',fresh:'Mints absent from the earlier sample and observed since. They may predate the sample. Ranked by liquidity.',price:'Base token USD price at each observation.',reserve:'USD pool reserves can move with prices as well as deposits or withdrawals.'}
 return pageTitle('changes','What Changed?','Two saved observations, side by side. Open a row to inspect the evidence.')+
 switches('change',Object.entries(metrics))+`<div class="period"><span>${when((cat?data.baseCategories:data[base]).at)} &nbsp; → &nbsp; ${when((cat?data.categories:data.radar).at)}</span>${cat?'':switches('base',[['morning','Recent baseline'],['prior','Earlier baseline']])}</div>
 ${insight(rows,k)}<p class="note">${info[k]} ${!cat&&!fresh?'Matched by Solana mint and pool. Sorted by absolute differences in the original units. Snapshot times above, individual read times inside.':''}</p>
 <div class="table changes"><div class="tr label"><span>${cat?'Category':'Token · mint'}</span><span>${fresh?'Observed':'Earlier'}</span><span>${fresh?'Liquidity':'Latest'}</span><span>${fresh?'Vol · 24h':'Change'}</span><span></span></div>
 ${rows.map(r=>`<button class="tr" data-open="${action(r,base)}"><span><b>${esc(r.c.name)}</b>${cat?'':`<small>${code(r.c.mint)}</small>`}</span><span>${fresh?when(r.c.at):measured(r.prev,k)}</span><span>${measured(r.value,k)}</span><span>${fresh?usd(r.c.volume):delta(r.d,unit(k))}</span><span><span class="ne" aria-hidden="true">→</span></span></button>`).join('')||'<p>No distinct comparable readings for this selection. Try another baseline.</p>'}</div>`
}
function changeDetail({c,b,k,d,value,prev},base){
 if(k==='category')return category(c)
 const time=x=>when(k==='top'?x.infoAt:x.at)
 finding=b?`${c.name} on Solana · ${k==='volume'?'Rolling 24h volume':metrics[k]} ${measured(prev,k)} → ${measured(value,k)} (${signed(d,unit(k))}).\n${time(b)} → ${time(c)}\nDaily Gecko · Data provided by CoinGecko\n${gt+c.pool}`:''
 return story('What Changed? · Solana',esc(c.name),`<h3>${metrics[k]} ${b?delta(d,unit(k)):''}</h3>
 ${b?explain(time(b),measured(prev,k)):`<p>This mint was absent from the sample at ${when(data[base].at)}. Its launch date cannot be inferred from this.</p>`}
 ${explain(time(c),measured(value,k))}
 <p>${b?'Matched the same pool and mint in both snapshots.':'New to this sample.'} ${k==='volume'?'These are rolling windows. The difference is not new trade volume.':''} ${k==='top'?'A positive shift means higher concentration. Metadata times can differ from market reads.':''}</p>
 ${b?'<button class="copy" id="copy">Copy finding with source</button>':''}
 <h3>Market reads</h3>
 <div class="note">${b?when(b.at)+' → ':''}${when(c.at)}</div>
 ${['price','volume','reserve'].map(t=>explain(metrics[t],(b?measured(b[t],t)+' → ':'')+measured(c[t],t))).join('')}
 <h3>Mint metadata</h3><div class="note">${b?when(b.infoAt)+' → ':''}${when(c.infoAt)}</div>
 ${[['top','Top 10 holders',share],['issue','Mint authority',authority],['freeze','Freeze authority',authority]].map(([t,label,f])=>explain(label,(b?f(b[t])+' → ':'')+f(c[t]))).join('')}
 ${identity(c)}`)
}


const feeds={global:'Global market',coins:'Assets & 7d charts',categories:'Category index',pools:'New Solana pools',trend:'Trending pools',multi:'Radar pool updates',radar:'Solana radar',activity:'Collector activity'}
function story(tag,title,body){return `<div class="label">${tag}</div><h2 id="title">${title}</h2>${body}`}
function sources(){
 return story('Daily Gecko · Method','Data & timestamps',`<p>Reads are checked on demand every ten minutes. Provider times may differ. Failed feeds keep their last successful snapshot.</p>
 ${Object.entries(feeds).map(([k,v])=>explain(v+(data.failed?.includes(k)?' · retained':''),when(data[k].at))).join('')}
 <p>${external(cg,'CoinGecko')} supplies global totals, market prices and categories. Price charts show seven days of sampled history. Percentage changes beside them cover 24 hours.</p>
 <p>${external('https://www.geckoterminal.com/solana','GeckoTerminal')} supplies Solana pool observations. ${external('https://github.com/Gorustt/long-tail-rebalancer/tree/guardian-data/snapshot','Guardian’s collector')} supplies archived market and token metadata. Dates are UTC, values in USD. Coverage is sampled.</p>
 <p class="note">Last check · ${when(data.checked)}. For research only.</p>`)
}
function openStory(key){
 const [type,id,pool,base]=key.split(':')
 let html
 if(type==='brief')html=brief()
 if(type==='sources')html=sources()
 if(type==='category')html=category(data.categories.rows.find(r=>r.id===id))
 if(type==='coin'){
  const c=coin(id)
  html=story('7 days · CoinGecko',c.name,`<h3>${price(c.price)} &nbsp; ${delta(c.change)} · 24h</h3>${spark(c,true)}
  ${c.line?.length?explain('Sampled 7d low / high',price(Math.min(...c.line))+' / '+price(Math.max(...c.line))):'<p>History unavailable.</p>'}
  ${explain('24h volume',usd(c.volume))}${explain('Price observed',when(c.at))}<p>${external(cg+'coins/'+id,'Source on CoinGecko')}</p>`)
 }
 if(type==='pool')html=poolDetail(pools().find(x=>x.pool===id))
 if(type==='change')html=changeDetail(comparisons(id,base).find(r=>(r.c.pool||r.c.id)===pool),base)
 $('article').innerHTML=html
 $('dialog').showModal()
 $('dialog').scrollTop=0
}
function render(){
 if(!data)return
 const tab=location.hash.slice(1)
 const page=['radar','discovery','changes'].includes(tab)?tab:'brief'
 document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+page?'page':'false'))
 const old=Date.now()-data.global.at>3600000
 const delayed=Object.keys(feeds).filter(k=>data.failed?.includes(k)||Date.now()-data[k].at>3600000)
 $('#stamp').textContent=(old||offline?'Saved ':'Updated ')+clock(data.global.at)
 $('#sources').classList.toggle('stale',old||offline)
 $('#notice').innerHTML=offline?'Showing the saved edition. Refresh to check for newer readings.':delayed.length?`<button data-open="sources">Earlier readings for ${delayed.map(k=>feeds[k]).join(', ')}. View source times <span class="ne" aria-hidden="true">→</span></button>`:''
 $('#page').innerHTML=page==='brief'?hero():page==='changes'?changes():page==='radar'?
 pageTitle('radar','Narrative Radar',`${data.categories.rows.length} market themes ranked by rolling 24h capitalization change or trading volume. Select a category for the leading tokens and evidence.`)+radar():
 pageTitle('discovery','Early Discovery','A field guide to emerging Solana pools. Select a pair to inspect trading pace, holder concentration and token authorities.')+discovery()
}
async function update(manual=false){
 $('#refresh').disabled=true
 const fetchData=async path=>{
  const r=await fetch(path,{signal:AbortSignal.timeout(18000),cache:'no-cache'})
  if(!r.ok)throw Error('No feed')
  return r.json()
 }
 const pending=fetchData('/api/edition').catch(()=>null)
 if(!data){
  const first=await Promise.race([pending,new Promise(r=>setTimeout(r,700))])
  if(!first){
   try{data=await fetchData('/edition.json');offline=true;render()}catch{}
  }
 }
 const result=await pending
 offline=!result
 if(result)data=result
 if(!data)$('#page').textContent='Unable to load the edition. Please use the refresh button to try again.'
 render()
 $('#refresh').disabled=false
 if(manual&&data&&!$('#notice').textContent){
  const msg='Latest available edition · checked '+clock(data.checked)
  $('#notice').textContent=msg
  setTimeout(()=>{if($('#notice').textContent===msg)$('#notice').textContent=''},3000)
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button')
 if(e.target===$('dialog')||el?.classList.contains('close'))$('dialog').close()
 if(el?.dataset.open&&data)openStory(el.dataset.open)
 if(el?.dataset.filter){filter[el.dataset.filter]=el.dataset.value;render()}
 if(el?.id==='refresh')update(true)
 if(el?.id==='copy'){
  const fallback=()=>{el.outerHTML=`<textarea aria-label="Finding with source" readonly>${esc(finding)}</textarea>`;$('textarea').select()}
  if(!navigator.clipboard)return fallback()
  navigator.clipboard.writeText(finding).then(()=>{el.textContent='Copied with source'}).catch(fallback)
 }
})
window.addEventListener('hashchange',()=>{$('dialog').close();render();scrollTo(0,0)})
update()
