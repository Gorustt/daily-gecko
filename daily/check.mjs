import {chromium,devices} from 'playwright'
import {mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const url=process.argv[2]||'http://127.0.0.1:3811/'
const path=process.env.CAPTURE||'/tmp/daily-review'
mkdirSync(path,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
try{
 for(const width of process.env.ANDROID_ONLY?[412]:[1440,412,390,768,320]){
  const page=await browser.newPage(width===412?devices['Pixel 7']:{viewport:{width,height:width===1440?1000:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(9000)
  const res=page.waitForResponse(r=>r.url().endsWith('/api/edition'),{timeout:24000})
  const index=await page.goto(url,{timeout:30000})
  console.log(width===412?'Pixel 7 Android 14':width, 'landing',index.status(),new URL(page.url()).origin)
  assert.equal(index.status(),200)
  assert.equal(new URL(page.url()).origin,new URL(url).origin)
  const response=await res
  console.log('Edition HTTP',response.status())
  assert.equal(response.status(),200)
  const d=await response.json()
  assert(d.checked>Date.now()-1800000,'Only a saved feed is available')
  assert(d.radar.at>d.morning.at,'Missing comparison history')
  await page.waitForSelector('.hero')
  await page.waitForSelector('#refresh:enabled')
  await page.evaluate(()=>document.fonts.ready)
  console.log(width,'Observed',new Date(d.global.at),d.global.cap,d.failed,await page.innerText('h1'))
  const shot=async name=>{
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
   if(overflow)errors.push(name+' overflow')
   if(width>=390)await page.screenshot({path:path+'/'+name+'-'+width+'.png',fullPage:true})
  }
  const open=async selector=>{
   await page.locator(selector).first().click()
   await page.waitForSelector('dialog[open]')
   const text=await page.innerText('article')
   assert.doesNotMatch(text,/undefined|NaN|Infinity/)
   await page.keyboard.press('Escape')
   return text
  }
  await shot('brief')
  assert.match(await open('.primary'),/distinct pools/)
  for(const id of ['bitcoin','ethereum','solana']){
   const c=d.coins.rows.find(x=>x.id===id)
   const t=await page.innerText('[data-open="coin:'+id+'"]')
   assert(t.includes(c.price.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})))
   assert((await open('[data-open="coin:'+id+'"]')).includes('Sampled 7d'))
  }
  await open('#sources')
  const nav=async id=>{
   await page.click('nav a[href="#'+id+'"]')
   await page.waitForSelector('nav a[aria-current=page][href="#'+id+'"]')
   await shot(id)
  }
  await nav('radar')
  const ct=await open('.radar button')
  assert(ct.includes(d.categories.rows[0].name))
  assert(ct.includes(Math.abs(d.categories.rows[0].change).toFixed(2)))
  await page.click('[data-value=volume]')
  await nav('discovery')
  const pt=await open('.pools button')
  assert([...d.pools.rows,...d.multi.rows,...d.trend.rows].some(r=>pt.includes(r.mint)&&pt.includes(r.pool)))
  await page.click('[data-value=recent]')
  await open('.pools button')
  await page.click('[data-value=trend]')
  await open('.pools button')
  await nav('changes')
  const txt=await open('.changes button')
  await page.locator('.changes button').first().click()
  await page.locator('#copy').click()
  await page.waitForSelector('textarea, #copy:has-text("Copied")')
  await page.keyboard.press('Escape')
  const a=d.radar.rows.find(r=>txt.includes(r.pool)&&txt.includes(r.mint))
  const b=d.morning.rows.find(r=>r.pool===a.pool&&r.mint===a.mint)
  assert(txt.includes(Math.abs(100*(a.reserve/b.reserve-1)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})))
  if(width===1440)console.log('Verified',ct.slice(0,170),pt.slice(0,265),txt.slice(0,235))
  for(const k of ['price','volume','top','category','fresh']){
   await page.click('[data-value="'+k+'"]')
   if(await page.locator('.changes button').count())await open('.changes button')
  }
  await page.click('[data-value=prior]')
  await page.click('[data-value=reserve]')
  await page.click('.brand')
  await page.waitForSelector('.hero')
  await open('.stories button')
  console.log('Verified all four sections',width,d.categories.rows.length,'categories',d.pools.rows.length,'new pools')
  await page.close()
  assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
