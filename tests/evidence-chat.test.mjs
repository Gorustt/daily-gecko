import test from 'node:test';
import assert from 'node:assert/strict';
import { client, createSession, plan, participation, gtLink } from '../src/dashboard/site/evidence.mjs';
import { render } from '../src/dashboard/site/desk.mjs';
import worker, { _resetForTests } from '../worker/guardian-api.mjs';
import { validateEvidence, selectNext } from '../worker/next-check.mjs';

const base = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const quote = 'So11111111111111111111111111111111111111112';
const alt = 'BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY';
const address = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9';
const second = '3WY9N19nTtPSqrbWTeaFn2HfJ9MfdyLRSrRvy97GnDgY';
const initial = Date.parse('2026-12-14T10:20:00Z');
const related = id => ({data:{id:'solana_' + id}});
function pool(mint = base, id = address, age = 7200, reserve = '22000') {
  return { type:'pool', id:'solana_' + id, attributes:{ address:id, name:'Bonk / SOL', pool_created_at:new Date(initial-age*1000).toISOString(),
    price_change_percentage:{ h1:'-8.1',h24:'42' }, reserve_in_usd:reserve, base_token_price_usd:'0.001', volume_usd:{h1:'90',h24:'1200'},
    transactions:{ h1:{buys:5,sells:3,buyers:2,sellers:3} } }, relationships:{base_token:related(mint),quote_token:related(quote),dex:{data:{id:'test-dex'}}} };
}
const info = (mint = base) => ({data:{id:'solana_' + mint,type:'token',attributes:{ address:mint,mint_authority:'no',freeze_authority:'yes',
  developer_holding_percentage:'0',holders:{count:113,distribution_percentage:{top_10:'45.23'}} }}});
const swap = (side, volume, ch, wallet = alt) => ({type:'trade',id:ch,attributes:{
  block_timestamp:new Date(initial-20000).toISOString(),tx_hash:ch.repeat(87),tx_from_address:wallet,volume_in_usd:volume,
  from_token_address:side === 'sell' ? base : quote,to_token_address:side === 'sell' ? quote : base,kind:'buy'
}});
const trades = {data:[swap('sell',500,'2'),swap('buy',30,'3',base),swap('buy',70,'4')]};
function session(overrides = {}) {
  let clock = initial;
  const urls = [];
  const data = { pools:{data:[pool()]}, pool:{data:pool()}, search:{data:[pool(),pool(alt,second)]}, info:info(), trades, ...overrides };
  const read = client(async url => {
    urls.push(url);
    const path = new URL(url).pathname;
    const k = path.endsWith('/new_pools') ? 'new' : path.endsWith('/trending_pools') ? 'trending' :
      path.endsWith('search/pools') ? 'search' : path.endsWith('/pools') ? 'pools' : path.endsWith('/trades') ? 'trades' :
      path.endsWith('/info') ? 'info' : path.endsWith('/search') ? 'coins' : path.endsWith('/price') ? 'price' : 'pool';
    return typeof data[k] === 'number' ? Response.json({}, {status:data[k]}) : Response.json(data[k]);
  },() => clock);
  const s = createSession({read,now:() => clock});
  return { ...s, data, urls, advance(ms) { clock+=ms; }, ask: (question, select) => s.run(s.interpret(question),select) };
}
test('English routes respect the literal subject, requested scope and explicit expert commands',()=>{
  for (const [q,intent] of [['Why is BONK moving?','move'],['Who controls BONK?','risk'],['Check BONK','overview'],
    ['Is BONK volume organic?','activity'],['Is BONK on Solana safe?','risk'],['How liquid is BONK?','liquidity'],['Can I sell $500 of BONK?','exit']]) {
    assert.equal(plan(q).term,'BONK',q);
    assert.equal(plan(q).intent,intent,q);
  }
  assert.equal(plan('Check SOL').global,true);
  assert.equal(plan('Check SOL on Solana').global,false);
  for (const q of ['Compare BONK vs WIF','Deep research '+base, 'How does Guardian work?','What did you buy today?']) assert.equal(plan(q),null);
});
test('invalid, truncated and unsupported addresses never borrow a prior identity or hit providers',async()=>{
  const s = session();
  for (const q of ['mint FAKE', '0x'+'f'.repeat(40),'pool:abc','X'.repeat(32),base.slice(0,10)+'…Pump',base+'0']) assert.ok((await s.ask(q)).error,q);
  assert.equal(s.urls.length,0);
});
test('duplicate symbols stay unresolved, ordinal preserves risk and uses the selected mint',async()=>{
  const s = session({ pools:{data:[pool(alt,second)]},info:info(alt) });
  const list = await s.ask('Is BONK safe?');
  assert.equal(list.choices.length,2);
  assert.equal(s.urls.length,1);
  const report = await s.ask('the second one');
  assert.equal(report.row.mint,alt);
  assert.equal(report.intent,'risk');
  assert.equal(report.details.dev,0);
  assert.match(render(report),/Freeze authority can block/);
  assert.ok(s.urls.at(-1).endsWith(alt+'/info'));
});
test('a similar name is not an exact match and an explicit Solana request cannot turn global',async()=>{
  const s = session();
  const r = await s.ask('Check bonky on Solana');
  assert.match(r.error,/No exact match/);
  assert.equal(s.urls.length,1);
});
test('global full-name match beats unrelated tickers, stale data disables benchmark, exact link stays visible',async()=>{
  const s = session({ coins:{coins:[{id:'bitcoin',name:'Bitcoin',symbol:'BTC'},{id:'other',name:'Other',symbol:'BITCOIN'}]},
    price:{bitcoin:{usd:12345,usd_24h_change:4,last_updated_at:initial/1000},ethereum:{usd_24h_change:-1,last_updated_at:initial/1000}} });
  const r = await s.ask('Check Bitcoin');
  assert.equal(r.id,'bitcoin');
  assert.match(render(r),/5 percentage points/);
  assert.match(render(r),/coingecko.com\/en\/coins\/bitcoin/);
  s.advance(3600000);
  assert.equal(s.interpret('its price'),null);
  assert.match(render(await s.ask('cg:bitcoin')),/Stale or undated/);
});
test('duplicate listing symbols require a pick; explicit ID skips search',async()=>{
  const s = session({coins:{coins:[{id:'one',symbol:'btc'},{id:'two',symbol:'btc'}]},price:{two:{usd:1}}});
  assert.equal((await s.ask('BTC')).choices.length,2);
  assert.equal((await s.ask('the second one')).id,'two');
  assert.equal((await s.ask('cg:two')).price,1);
  assert.equal(s.urls.length,2);
});
test('new pair excludes old pools, suppresses copied long windows and links to the exact pool',async()=>{
  const p = pool(base,address,60);
  const s = session({ new:{data:[p,pool(alt,second,90000)]},pool:{data:p} });
  const list = await s.ask('new pairs');
  assert.equal(list.choices.length,1);
  const r = await s.ask('first');
  assert.equal(r.metrics.full,false);
  assert.equal(r.metrics.change,null);
  assert.ok(render(r).includes(gtLink('pools',address)));
  assert.doesNotMatch(render(r),/-8.1%/);
});
test('raw pool, raw mint, and explicit pool preserve pair and reject a mismatch on follow-up',async()=>{
  for (const q of [base,address,'pool '+address]) {
    const s = session({search:{data:[pool()]}});
    const r = await s.ask(q);
    assert.equal(r.row.mint,base);
    assert.equal(r.row.address,address);
    s.data.pool={data:pool(alt)};
    s.advance(61000);
    assert.match((await s.ask('is it safe?')).error,/not be verified/);
    assert.equal(s.interpret('What changed?').address,address);
    s.advance(901000);
    assert.equal(s.interpret('what changed?'),null);
  }
});
test('swaps are direction checked, transaction examples are linked, follow-up amount changes only size', async()=>{
  const s = session();
  const r = await s.ask('Exit check for pool '+address+' $500');
  assert.equal(r.exit.examples.length,1);
  assert.equal(r.flow.sellUsd,500);
  assert.equal(r.flow.buyUsd,100);
  assert.equal(r.participants.largest,95);
  assert.ok(render(r).includes('https://explorer.solana.com/tx/'+'2'.repeat(87)));
  const other = await s.ask('What about $1000?');
  assert.equal(other.exit.examples.length,0);
  assert.equal(other.row.address,address);
  assert.equal(s.urls.length,2);
});
test('sample concentration excludes duplicates and rejected signatures and never infers people',()=>{
  const rows = ['a','a','b','c'].map((signature,i) => ({signature,volume:i+1,time:2,wallet:'w'+i}));
  assert.deepEqual(participation({rows,excludedSignatures:new Set(['b'])},1,3),{trades:1,wallets:1,largest:100});
  assert.equal(participation(null,1,3),null);
});
test('missing fields and wrong metadata cannot turn into zero, known controls or a pass', async()=>{
  const p=pool(); p.attributes.reserve_in_usd = null; p.attributes.base_token_price_usd = true;
  const s = session({pool:{data:p},info:info(alt),trades:500});
  const r = await s.ask('pool '+address);
  assert.equal(r.row.reserve,null);
  assert.equal(r.row.price,null);
  assert.equal(r.details,null);
  assert.match(render(r),/metadata could not be verified/);
  assert.match(render(r),/HTTP 500/);
  assert.doesNotMatch(render(r),/Enabled|Disabled|45.23|Entry OK/);
});
test('liquidity deltas require a newer exact-pair observation, cache hits do not reset the baseline',async()=>{
  const s = session();
  await s.ask('pool '+address);
  s.advance(5000);
  assert.match(render(await s.ask('What changed?')),/cached read/);
  s.data.pool={data:pool(base,address,7200,'11000')};
  s.advance(60000);
  const r=await s.ask('What changed?');
  assert.equal(r.baseline.at,initial);
  assert.match(render(r),/liquidity changed by -50%/);
  s.reset();
  assert.equal(s.interpret('What changed?'),null);
});
test('concurrent reads share one request and a rate limit cools down that origin only',async()=>{
  let reads=0;
  const get=client(async () => {reads++;return Response.json({}, {status:429});});
  const url='https://api.geckoterminal.com/test';
  await Promise.all([get(url),get(url)]);
  assert.match((await get(url+'2')).error,/Rate limit/);
  assert.equal(reads,1);
  await get('https://api.coingecko.com/test');
  assert.equal(reads,2);
});
test('timeout aborts the read and a malformed upstream response is unverified',async()=>{
  const get=client((url,{signal})=> new Promise((_,reject)=>signal.addEventListener('abort',reject)),Date.now,10);
  assert.match((await get('https://example.com/')).error,/timed out/);
  assert.ok((await client(async()=>new Response('invalid'))('https://example.com/')).error);
});
test('bridge honors original cache timestamps and never switches providers on a quota brake',async()=>{
  const calls=[];
  const read=client(async url=>{
    calls.push(url);
    return url.endsWith('info') ? Response.json({},{status:503}) : Response.json({data:pool()},{headers:{'x-guardian-retrieved':new Date(initial).toISOString(),'x-guardian-cache':'hit'}});
  },()=>initial+5000,500,()=> 'https://bridge.example');
  const r=await createSession({read}).run(plan('Risk check for pool '+address));
  assert.equal(r.at,initial);assert.equal(r.cached,true);
  assert.ok(r.info.error);
  assert.equal(calls.length,2);
  assert.ok(calls.every(u=>u.startsWith('https://bridge.example/api/cg/onchain/')));
});
test('next check runs one selected tool, retains pool and discards unsupported model output',async()=>{
  const s=session();
  await s.ask('Risk check for pool '+address);
  const r=await s.ask('Choose the next check',async facts=>{
    assert.equal(facts.freezeEnabled,true);
    assert.ok(!JSON.stringify(facts).includes(base));
    return 'activity';
  });
  assert.equal(r.selection.ai,true); assert.equal(r.row.address,address);
  const retry=await s.ask('What should I monitor next?', async()=> 'untrusted prose');
  assert.equal(retry.selection.ai,false);assert.equal(retry.row.address,address);
  assert.doesNotMatch(render(retry),/untrusted/);
});
test('Worker passes only validated facts to the model, with no identity, and no model prose to the client',async t=>{
  _resetForTests();
  const facts={intent:'overview',poolAgeMinutes:50,liquidityUsd:4500,priceChangePct:null,singleLegTrades:null,largestInitiatorPct:null,
    top10Pct:50,mintEnabled:false,freezeEnabled:null,tradesRead:false,infoRead:true,address:base};
  assert.equal(validateEvidence({...facts,top10Pct:1000}),null);
  const env={CHAT_API_KEY:'fixture'};
  const post=async()=>worker.fetch(new Request('https://example.org/api/next-check',{method:'POST',body:JSON.stringify(facts)}),env);
  const original=globalThis.fetch;
  t.after(()=>{ globalThis.fetch=original; _resetForTests(); });
  let body;
  globalThis.fetch=async (_,init)=>{body=init.body;return Response.json({choices:[{message:{content:'activity'}}]});};
  assert.deepEqual(await (await post()).json(),{tool:'activity'});
  assert.ok(!body.includes(base));
  assert.equal(await selectNext(env,facts,async()=>Response.json({choices:[{message:{content:'risk. buy now'}}]})),null);
  globalThis.fetch=async()=>Response.json({},{status:429});
  assert.equal((await post()).status,503);
});

test('old pool buttons keep both sides bound and cannot silently substitute the quote asset', async () => {
  const s = session({new:{data:[pool()]}});
  const list = await s.ask('New Solana pools');
  assert.match(render(list),new RegExp('data-expected="' + base + '" data-other="' + quote + '"'));
  s.reset();
  const parsed = s.interpret('Check pool ' + address,{expected:base,other:quote});
  s.data.pool.data.relationships.quote_token = related(alt);
  assert.ok((await s.run(parsed)).error);
  assert.ok(s.interpret('Choose the next check').error);
});
test('different endpoints cannot count near-simultaneous reads as independent liquidity observations', async () => {
  const s = session();
  await s.ask('mint '+base);
  s.advance(3000);
  const r = await s.ask('What changed?');
  assert.equal(r.baseline,null);
  assert.match(render(r),/cached read/);
  assert.equal(s.urls.filter(u=>u.includes('/pools/'+address+'?')).length,0);
  assert.match(render(r),/less than 0.01×/);
  s.advance(61000);
  assert.equal((await s.ask('What changed?')).baseline.at,initial);
});
test('exact name matching uses the full provider name even when the display label is shortened', async () => {
  const name = 'Extraordinary Little Critters';
  const s = session({ search:{data:[pool()],included:[{id:'solana_'+base,type:'token',attributes:{address:base,name,symbol:'ELC'}}]} });
  assert.ok((await s.ask('Check '+name.slice(0,24)+' on Solana')).error);
  assert.equal((await s.ask('Check '+name+' on Solana')).row.mint,base);
  assert.equal(s.interpret('Is '+base+' a good entry?'),null);
});


test('absent reserves still allow verification of swap direction for the exact pair', async () => {
  const s = session({ pool:{data:pool(base,address,45,null)} });
  const r = await s.ask('Check pool '+address);
  assert.equal(r.move.rows.length,0);
  assert.equal(r.flow.sellUsd,500);
  assert.match(render(r),/reserves are unavailable/);
  assert.doesNotMatch(render(r),/No exact pool was verified/);
});


test('health enables the browser to use the actual Worker router for pair, trades and next check',async t=>{
  _resetForTests();
  const env={COINGECKO_API_KEY:'fixture',COINGECKO_TIER:'demo',CHAT_API_KEY:'fixture'};
  const origin='https://guardian.example';
  const request = (url,init) => worker.fetch(new Request(url,init),env,{});
  const health = await (await request(origin+'/api/health')).json();
  assert.ok(health.nextCheck && health.receipts && health.coingecko);
  const disabled=await (await worker.fetch(new Request(origin+'/api/health'),{},{})).json();
  assert.equal(disabled.nextCheck,false);
  assert.equal(disabled.coingecko,false);
  const original=globalThis.fetch;
  t.after(()=>{ globalThis.fetch=original; _resetForTests(); });
  const routes=[];
  globalThis.fetch=async url=>{
    const path=new URL(url).pathname;
    routes.push(path);
    if(path.endsWith('/chat/completions')) return Response.json({choices:[{message:{content:'activity'}}]});
    if(path.endsWith('/trades')) return Response.json({data:[]});
    if(path.endsWith('/info')) return Response.json(info());
    return Response.json({data:pool()});
  };
  const s=createSession({read:client(request,Date.now,6500,()=>health.receipts && health.coingecko && origin)});
  const first=await s.run(s.interpret('Risk check for pool '+address));
  assert.equal(first.provider,'CoinGecko Onchain');
  assert.equal(first.details.top,45.23);
  const follow=await s.run(s.interpret('Choose the next check'), async facts=>{
    const res=await request(origin+'/api/next-check',{method:'POST',body:JSON.stringify(facts)});
    return (await res.json()).tool;
  });
  assert.equal(follow.selection.ai,true);
  assert.equal(follow.intent,'activity');
  assert.equal(follow.row.address,address);
  assert.equal(routes.length,4);
  assert.ok(routes.at(-1).endsWith('/pools/'+address+'/trades'));
});
