import {safeName,validChatAddress} from '../src/dashboard/site/identity.mjs'
import {verifyPool} from '../src/dashboard/site/exit-evidence.mjs'

const CG='https://api.coingecko.com/api/v3/', GT='https://api.geckoterminal.com/api/v2/networks/solana/'
const raw='https://raw.githubusercontent.com/Gorustt/long-tail-rebalancer/guardian-data/snapshot/'
const include='?include=base_token,quote_token'
const urls={
 global:CG+'global', categories:CG+'coins/categories',
 coins:CG+'coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&sparkline=true&price_change_percentage=24h,7d',
 radar:raw+'radar.json',activity:raw+'activity.json',pools:GT+'new_pools'+include,trend:GT+'trending_pools'+include
}
const categoryNames={
 'artificial-intelligence':'Artificial Intelligence','ai-agents':'AI Agents','layer-2':'Layer 2','layer-1':'Layer 1',
 'solana-meme-coins':'Solana Memes','meme-token':'Meme Coins','decentralized-finance-defi':'DeFi',depin:'DePIN',
 'decentralized-exchange':'Decentralized Exchanges','gaming':'Gaming','infrastructure':'Infrastructure',
 'real-world-assets-rwa':'Real World Assets','privacy':'Privacy',rollup:'Rollups',storage:'Storage',
 'prediction-markets':'Prediction Markets','liquid-staking':'Liquid Staking','dog-themed-coins':'Dog Memes'
}
const num=x=>((typeof x==='string'&&x.trim())||typeof x==='number')&&Number.isFinite(+x)?+x:null
const solId=x=>x?.split('solana_')[1]
const stamp=x=>Date.parse(x)||null
const tri=x=>typeof x==='boolean'?x:null
export function collector(r) {
 return r.tokens.filter(t=>validChatAddress(t.mint)&&validChatAddress(t.pool)&&t.info?.nsfw!==true&&stamp(t.ts)).map(t=>({
  mint:t.mint,pool:t.pool,name:safeName(t.symbol)||t.mint.slice(0,6),at:stamp(t.ts),age:num(t.ageHours),
  price:num(t.priceUsd),volume:num(t.volumeH24Usd),reserve:num(t.liquidityUsd),infoAt:stamp(t.info?.fetchedAt),
  top:num(t.info?.top10Pct),dev:num(t.info?.devHoldingPct),freeze:tri(t.info?.freezeAuthority),issue:tri(t.info?.mintAuthority)
 }))
}
export function selectPools(r) {
 return collector(r).filter(t=>t.age!==null && t.age>=0.25 && t.age<24 && t.reserve>0)
  .sort((a,b)=>(!!b.infoAt-!!a.infoAt)||b.reserve-a.reserve).slice(0,20).map(t=>t.pool)
}
function onchain(data,at){
 return data.data.flatMap(row=>{
  const a=row.attributes,mint=solId(row.relationships?.base_token?.data?.id)
  const pair=verifyPool(row,mint),created=stamp(a?.pool_created_at)
  if(!pair||!created||created>at)return []
  const v=num(a.volume_usd?.m5),long=num(a.volume_usd?.m15)
  const before=at-created>=900000&&v!==null&&long!==null&&long>=v?(long-v)/2:null
  return [{name:safeName(a.name?.split(' / ')[0])||mint.slice(0,6),pair:safeName(a.name),mint,pool:pair.address,
   dex:safeName(row.relationships.dex?.data?.id),created,at,v,before,pace:before>0?v/before:null,
   price:num(a.base_token_price_usd),reserve:num(a.reserve_in_usd),volume:num(a.volume_usd?.h1),
   buys:num(a.transactions?.h1?.buys),sells:num(a.transactions?.h1?.sells)}]
 })
}
export function normalize(k,d,at){
 let rows
 if(k==='global'){
  const g=d.data
  if(!(g.total_market_cap.usd>0))throw Error(k)
  return {at:g.updated_at*1000||at,cap:g.total_market_cap.usd,volume:num(g.total_volume.usd),change:num(g.market_cap_change_percentage_24h_usd),btc:num(g.market_cap_percentage.btc)}
 }
 if(k==='activity'){
  if(!stamp(d.to)||!Number.isFinite(d.pools))throw Error(k)
  return {at:stamp(d.to),from:stamp(d.from),pools:d.pools,tokens:d.tokens,blocked:d.blocked,cycles:d.cycles}
 }
 if(k==='coins'){
  rows=d.filter(c=>c.current_price>0&&stamp(c.last_updated)&&/^[a-z0-9_-]+$/.test(c.id)).map(c=>({
   id:c.id,ticker:safeName(c.symbol)?.toUpperCase(),name:safeName(c.name),price:c.current_price,change:num(c.price_change_percentage_24h),
   volume:num(c.total_volume),at:stamp(c.last_updated),line:['bitcoin','ethereum','solana'].includes(c.id)?c.sparkline_in_7d?.price?.filter(Number.isFinite):undefined
  }))
  if(!['bitcoin','ethereum','solana'].every(id=>rows.find(c=>c.id===id)))throw Error(k)
 }
 if(k==='categories'){
  rows=d.filter(x=>Object.hasOwn(categoryNames,x.id)&&Number.isFinite(x.market_cap_change_24h)&&stamp(x.updated_at)).map(x=>({
   id:x.id,name:categoryNames[x.id],change:x.market_cap_change_24h,volume:num(x.volume_24h),cap:num(x.market_cap),at:stamp(x.updated_at),
   leaders:(x.top_3_coins_id||[]).filter(v=>/^[a-z0-9_-]+$/.test(v))
  })).sort((a,b)=>b.change-a.change)
 }
 if(k==='radar'){rows=collector(d);at=stamp(d.generatedAt)}
 if(['trend','pools','multi'].includes(k))rows=onchain(d,at)
 if(!rows?.length||!at)throw Error(k)
 return {at:['coins','categories'].includes(k)?Math.min(...rows.map(r=>r.at)):at,rows}
}
export async function collect(old,read=async (key,url)=>{
 const res=await fetch(url,{headers:{accept:'application/json','user-agent':'DailyGecko/1.0'},signal:AbortSignal.timeout(7500)})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}){
 const out={...old,checked:Date.now(),failed:[]}
 async function load(k,url){
  try {
   const d=await read(k,url)
   const item=normalize(k,d,Date.now())
   if(out[k]?.at>item.at) throw Error('older')
   out[k]=item
   return d
  }catch(error){console.warn('Retained',k, error?.message?.slice(0,60));out.failed.push(k)}
 }
 await Promise.all(Object.entries(urls).map(async ([k,url])=>{
  const d=await load(k,url)
  if(k==='radar'&&d){
   const ids=selectPools(d)
   if(ids.length)await load('multi',GT+'pools/multi/'+ids.join(',')+include)
  }
 }))

 // Keep distinct observations. A missed polling interval must never become a zero delta.
 const baseline = old.baseCategories || old.categories
 out.baseCategories = out.categories.at > old.categories.at && old.categories.at-baseline.at>=21600000 ? old.categories : baseline
 if(out.radar.at>old.radar.at && old.radar.at-old.morning.at>=21600000){
  out.prior=old.morning
  out.morning=old.radar
 }
 return out
}
