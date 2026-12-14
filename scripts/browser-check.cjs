// UI regression without external services by default. --live exercises public APIs.
// --url=https://... exercises the rendered deployment instead of a loopback server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const live = process.argv.includes('--live');
const capture = process.argv.includes('--capture');
const url = process.argv.find(s => s.startsWith('--url='))?.slice(6);
const base = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const mint = 'So11111111111111111111111111111111111111112';
const address = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9';
const related = id => ({data:{id:'solana_'+id}});
const pool = {type:'pool', id:'solana_'+address, attributes:{ name:'Fixture / SOL', address, reserve_in_usd:'7654', base_token_price_usd:'0.05',
  pool_created_at:new Date(Date.now()-10000).toISOString(), volume_usd:{h1:'178'}, price_change_percentage:{h1:'97'} },
  relationships:{base_token:related(base),quote_token:related(mint)}};

async function run() {
  const proxy = process.env.HTTPS_PROXY;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    ...(live && proxy ? {proxy:{server:proxy,bypass:'localhost,127.0.0.1'}} : {})
  });
  const server = !url && require('./demo.cjs')();
  try {
    if (server) await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const p = await browser.newPage({viewport:{width:1366,height:845}});
    const errors = [], responses = new Map();
    p.on('pageerror', err => errors.push(err.message));
    p.on('response', res => {
      const u = new URL(res.url());
      if (/^api\.(coingecko|geckoterminal)\.com$/.test(u.hostname) || u.pathname.startsWith('/api/cg/')) {
        responses.set(u.pathname.split('/').at(-1), res);
        console.log('HTTP', res.status(), u.hostname, u.pathname);
      }
    });
    await p.route('**/*',async route=>{
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' || url && u.origin === new URL(url).origin) return route.continue();
      if (/^(fonts\.|assets\.|coin-images\.)/.test(u.hostname)) return route.abort();
      if (live) return route.continue();
      if (u.hostname !== 'api.geckoterminal.com') return route.abort();
      if (u.pathname.endsWith('/trades')) return route.fulfill({status:429,json:{},headers:{'Access-Control-Allow-Origin':'*'}});
      const fixture = u.pathname.endsWith('/new_pools') ? {data:[pool]} : u.pathname.endsWith('/info') ? {} : {data:pool};
      return route.fulfill({json:fixture,headers:{'Access-Control-Allow-Origin':'*'}});
    });
    const root = url || 'http://127.0.0.1:' + server.address().port;
    const res = await p.goto(root,{waitUntil:'domcontentloaded'});
    assert.equal(res.status(),200);
    await p.waitForFunction(()=>!!window.GuardianDesk,null,{timeout:12000});
    await p.waitForFunction(()=>document.querySelector('#ptxt').textContent !== 'Checking radar',null,{timeout:25000});
    const latest = p.locator('.ansbody').last();
    const fit = async () => {
      const bounds = await p.evaluate(()=>{
        const form = document.querySelector('#ask').getBoundingClientRect();
        return { overflow:document.documentElement.scrollWidth-innerWidth, right:form.right-innerWidth,
          clipped:form.bottom > innerHeight || form.top<0, threadOverflow:document.querySelector('#thread').scrollWidth - document.querySelector('#thread').clientWidth };
      });
      assert.ok(bounds.overflow<=1 && bounds.right<=1 && !bounds.clipped && bounds.threadOverflow<=2,JSON.stringify(bounds));
    };
    const shot = async name => {
      if (live && capture) await p.screenshot({path:path.join('docs/screenshots',name+'.png')});
    };
    async function turn(action) {
      const before = await p.locator('.ansbody').count();
      if (typeof action === 'string') {
        await p.fill('#q',action);
        await p.press('#q','Enter');
      } else await action.click();
      await p.locator('.ansbody').nth(before).waitFor({state:'attached',timeout:30000});
      await fit();
      return latest.innerText();
    }
    for (const [width,height,name] of [[1366,845,'chat-desktop'],[768,1024],[320,568],[390,844,'chat-phone']]) {
      await p.setViewportSize({width,height}); await fit();
      if (name) await shot(name);
    }
    assert.match(await turn(p.locator('#cat-case')),/Recorded case · Not live/);
    await p.click('#restart');
    assert.equal(await p.locator('.ansbody').count(),0);
    assert.match(await turn('mint: broken'),/complete 32-byte/);
    await p.click('#restart');
    if (live && process.argv.includes('--bonk')) {
      await p.setViewportSize({width:1366,height:845});
      await turn('Check BONK');
      const match = latest.locator('.asset-options button').filter({hasText:base});
      if (await match.count()) await turn(match);
      assert.ok(await latest.locator('a[href$="/tokens/'+base+'"]').count());
      await shot('bonk');
      const focus = await latest.locator('a[href*="/pools/"]').first().getAttribute('href');
      await turn('Is the volume organic?');
      assert.ok(await latest.locator('a[href="'+focus+'"]').count());
      await turn('What about $500?');
      assert.ok(await latest.locator('a[href="'+focus+'"]').count());
      await shot('sale');
      console.log('Verified BONK follow-ups',focus);
      assert.deepEqual(errors,[]);
      await p.click('#restart');
      await p.setViewportSize({width:390,height:844});
      if (process.argv.includes('--only')) return;
    }
    if (live) {
      const btc = await turn(p.locator('.starters button').last());
      assert.match(btc,/cg:bitcoin/i);
      const price = (await responses.get('price').json()).bitcoin.usd;
      assert.ok(btc.includes('$'+price.toLocaleString('en-US',{maximumFractionDigits:2})),btc);
      console.log('Verified exact BTC quote',price);
      await shot('market-phone');
      await p.click('#restart');
    }
    const list = await turn(p.locator('.starters button').first());
    assert.match(list,/New Solana pools/i);
    const first = latest.locator('.asset-options button').first();
    const selected = (await first.getAttribute('data-q')).split(' ').at(-1);
    const row = (await responses.get('new_pools').json()).data.find(x => x.attributes.address === selected);
    assert.ok(row);
    const expected = row.relationships.base_token.data.id.slice(7);
    await shot('discovery-phone');
    const report = await turn(first);
    assert.ok(report.includes('Solana') || report.includes('SOLANA'),report);
    const actual = (await responses.get(selected).json()).data;
    assert.equal(actual.relationships.base_token.data.id,'solana_'+expected);
    assert.equal(await latest.locator('a[href$="/pools/'+selected+'"]').count() >= 1,true);
    assert.ok(await latest.locator('a[href$="/tokens/'+expected+'"]').count() >= 1);
    const reserve = Number(actual.attributes.reserve_in_usd);
    if (actual.attributes.reserve_in_usd != null && reserve >= 1) {
      const expectedUSD = '$'+reserve.toLocaleString('en-US',{notation:reserve<10000?'standard':'compact',maximumFractionDigits:2});
      assert.ok(report.includes(expectedUSD),report);
      console.log('Verified exact pool and USD reserve',selected,reserve);
    }
    if (actual.attributes.reserve_in_usd == null) {
      assert.match(report,/reserves are unavailable/);
      assert.doesNotMatch(report,/No exact pool was verified/);
    }
    if (!live) {
      assert.match(report,/Rate limit/);
      assert.doesNotMatch(report,/97%/);
    }
    await shot('pool-phone');
    await p.setViewportSize({width:1366,height:845});
    await p.evaluate(()=>{const thread=document.querySelector('#thread');const last=thread.lastElementChild;thread.scrollTop+=last.getBoundingClientRect().top-thread.getBoundingClientRect().top-8;});
    await shot('pool-desktop');
    if (live) {
      assert.match(await turn('Choose the next check'), /selected a follow-up/);
      assert.ok((await latest.innerHTML()).includes('/pools/'+selected));
      await p.click('[data-v=radar]');
      await p.click('[data-f=young]');
      await p.locator('#rlist [data-tok]').first().waitFor({timeout:10000});
      await shot('new-radar');
      await p.locator('#rlist [data-tok]').first().click();
      await p.locator('#sheet [data-q]').first().waitFor();
      await p.keyboard.press('Escape');
      await p.click('[data-v=home]');
    } else {
      assert.match(await turn('What changed?'),/cached read/);
      assert.match(await turn('Check Bitcoin'),/unavailable/);
    }
    for (const section of ['agent','watch','radar','home']) {
      await p.click('[data-v='+section+']');
      assert.ok(await p.locator('#v-'+section).isVisible());
    }
    assert.deepEqual(errors,[]);
    console.log(live ? 'LIVE browser checks passed' : 'FIXTURE browser checks passed');
  } finally {
    await browser.close();
    if (server) server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
