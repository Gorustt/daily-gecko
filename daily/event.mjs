// Inspect only public organizer copy for the track and submission rules.
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const page=await browser.newPage()
 const inspect=async url=>{
  const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000})
  await page.waitForTimeout(3000)
  const body=await page.innerText('body')
  console.log(res.status(),page.url(),body.replace(/\n+/g,' ').slice(0,12000))
 }
 await inspect('https://superteam.fun/earn/hackathon/long-tail')
 const tracks=await page.locator('a[href]').evaluateAll(nodes=>nodes.filter(n=>/analytics|media/i.test(n.textContent+' '+n.href)).map(n=>n.href))
 const track=tracks.find(x=>x.startsWith('https://superteam.fun/earn/listing/'))
 if(track){
  await inspect(track)
  const link=await page.getByRole('link',{name:/Attribution guide/i}).first().getAttribute('href',{timeout:1500}).catch(()=>null)
  console.log('Attribution guide',link)
  if(link&&/^https:\/\/([a-z-]+\.)?coingecko\.com\//.test(link))await inspect(link)
 }
}finally{await browser.close()}
