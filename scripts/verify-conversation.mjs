// Live, no fixtures. Run with GUARDIAN_API_URL set to the project's Worker origin.
// Optional --public-only isolates browser market reads when the service is unavailable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {chromium} from 'playwright';
import {guardianPreview} from './guardian-preview.mjs';
import {previewFiles} from './preview-build.mjs';

const standalone=process.argv.includes('--public-only');
const capture=process.env.GUARDIAN_CAPTURE;
const assets=previewFiles(process.env.GUARDIAN_ASSETS || 'src/dashboard/site');
if (standalone) assets['index.html']=assets['index.html'].replace('content="same-origin"','content=""');
const app=guardianPreview(assets,process.env.GUARDIAN_API_URL);
const server=http.createServer(async(req,res)=>{
  try {
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,
      body:chunks.length?Buffer.concat(chunks):undefined});
    const out=await app.fetch(request);
    res.writeHead(out.status,Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch { res.writeHead(500).end(); }
});

await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  const path=process.env.CHROMIUM_PATH || ['/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f));
  const proxy=process.env.HTTPS_PROXY;
  browser=await chromium.launch({executablePath:path,...(proxy?{proxy:{server:proxy,bypass:'127.0.0.1,localhost'}}:{})});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],responses=[],model=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{
    const u=new URL(r.url());
    if(u.pathname.endsWith('/api/ask-v2')) model.push(r);
    if(u.hostname==='api.geckoterminal.com'||u.pathname.startsWith('/api/cg/onchain/')) responses.push(r);
  });
  await page.goto('http://127.0.0.1:'+(process.argv.includes('--runtime') ? 3811 : server.address().port)+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.GuardianDesk);
  const cards=page.locator('.ansbody');
  const last=cards.last();
  const shot=async label=>{
    if(!capture) return;
    fs.mkdirSync(capture,{recursive:true});
    await page.screenshot({path:capture+'/'+label+'.png'});
  };
  async function ask(q) {
    const before=await cards.count();
    if(typeof q==='string') {
      await page.fill('#q',q);await page.press('#q','Enter');
    } else await q.click();
    await cards.nth(before).waitFor({state:'attached',timeout:40000});
    const message=await last.innerText();
    console.log('Guardian turn',typeof q==='string'?q:'selected button',message.replace(/\s+/g,' ').slice(0,220));
    assert.doesNotMatch(message,/bridge is offline|specific asset or pool/);
    return message;
  }
  async function identity() {
    const pool=await last.locator('a[href*="/pools/"]').first().getAttribute('href',{timeout:4000});
    const mint=await last.locator('a[href*="/tokens/"]').first().getAttribute('href',{timeout:4000});
    return [mint.split('/').at(-1),pool.split('/').at(-1)];
  }
  for(const [name,selection,followups] of [
    ['triplet','yang pertama',['Bagaimana likuiditasnya?', 'Is the volume organic?']],
    ['claudia',null,['Apa risikonya?', 'What about $500?']]
  ]) {
    const m=model.length;
    const answer=await ask('Cek token '+name);
    await shot(name+'-choices');
    const choices=last.locator('.asset-options button');
    const options=await choices.count();
    assert.ok(options>=2,answer);
    const search=responses.findLast(r=>new URL(r.url()).searchParams.get('query')?.toLowerCase()===name);
    assert.equal(search?.status(),200);
    const rows=await search.json();
    const expected=await choices.first().locator('code').innerText();
    assert.ok(rows.data.some(r=>r.relationships?.base_token?.data?.id==='solana_'+expected));
    if(!standalone) {
      assert.equal(model.length,m+1);
      const ai=await model[m].json();
      const reader=ai.plan?.reader||ai.receipt?.reader;
      console.log('Guardian Gemini',name,model[m].status(),reader,ai.status);
      assert.equal(reader,'model');
      assert.match(answer,/Gemini/);
    }
    await ask(selection || choices.first());
    const active=await identity();
    assert.equal(active[0],expected);
    const detail=responses.findLast(r=>new URL(r.url()).pathname.endsWith('/tokens/'+expected+'/pools'));
    const pool=(detail?.ok() ? await detail.json() : rows).data.find(r=>r.attributes.address===active[1]);
    assert.equal(pool.relationships.base_token.data.id,'solana_'+expected);
    console.log('Verified',name,options,'choices',active.join(' '),'reserve',pool.attributes.reserve_in_usd);
    await shot(name+'-live');
    for(const q of followups) {
      const answer=await ask(q);
      assert.deepEqual(await identity(),active);
      if (/organic/.test(q)) assert.match(answer,/initiator|repeat activity/i);
      if (/risiko/.test(q)) assert.match(answer,/otoritas|pemegang/i);
      if (q.includes('$')) assert.match(answer,/sale|sales|sold/i);
      await shot(name+'-'+(q===followups[0]?'follow':'next'));
    }
    await page.click('#restart');
  }
  if (!standalone) {
    // Select a currently trending base token dynamically, with no fixture
    // or ticker list. Require the selected mint to survive research.
    await ask('Trending on Solana');
    const options=last.locator('.asset-options button');
    const trend=responses.findLast(r=>new URL(r.url()).pathname.endsWith('/trending_pools'));
    const body=await trend.json();
    const available=await options.locator('code').allTextContents();
    const listed=available.map(mint=>body.included?.find(t=>t.type==='token' && t.attributes?.address===mint)?.attributes)
      .filter(t=>t?.coingecko_coin_id && /^[a-zA-Z][a-zA-Z0-9]{2,14}$/.test(t.symbol) && !['triplet','claudia'].includes(t.symbol.toLowerCase()));
    assert.ok(listed.length,'No eligible listing in this trending page');
    const token=listed[0];
    const question='Could you walk me through the risks of holding $'+token.symbol+' on Solana?';
    await page.click('#restart');
    const m=model.length;
    const report=await ask(question);
    assert.equal(model.length,m+1);
    const reply=await model[m].json();
    const reader=reply.plan?.reader||reply.receipt?.reader;
    console.log('Guardian dynamic symbol',token.symbol,reader,reply.intent||reply.plan?.intent);
    assert.equal(reader,'model');
    assert.match(report,/Gemini/);
    if(await last.locator('.asset-options').count()) {
      const selected=last.locator('.asset-options button').filter({hasText:token.address});
      assert.equal(await selected.count(),1,'No matching mint on the current search page');
      await ask(selected);
    }
    const selected=await identity();
    assert.equal(selected[0],token.address);
    assert.match(await last.innerText(),/concentration|controls|authority|largest addresses|ownership/i);
    await shot('trending-research');
    await ask('Kenapa harganya turun dalam 24 jam terakhir?');
    assert.deepEqual(await identity(),selected);
    assert.match(await last.innerText(),/24 jam/);
    console.log('Verified dynamically selected mint',token.symbol,...selected);
    await shot('trending-followup');
  }

  assert.deepEqual(errors,[]);
  console.log('LIVE browser journeys passed',standalone?'public reads':'Gemini plus public reads');
} finally {
  if(browser) await browser.close();
  server.close();
}
