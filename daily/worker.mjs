// Build injects seed, assets and collect. Keep the full cache private to the Worker.
let cached, running
async function refresh(bucket) {
 const key='edition-v2.json'
 let old=cached||seed
 if(bucket){
  try {
   const saved=await (await bucket.get(key))?.json()
   if(saved?.checked>old.checked)old=saved
  }catch{ console.warn('Snapshot store unavailable') }
 }
 if(Date.now()-old.checked<600000)return old
 let updated
 if(bucket){
  // Prefer the shared, provider-authenticated edition. No keys in the site.
  try {
   const response=await fetch('https://daily-gecko-feed.bretta9404122.workers.dev/edition',{
    redirect:'manual',signal:AbortSignal.timeout(16000)
   })
   if(!response.ok)throw Error('Feed offline')
   const edition=await response.json()
   if(!(edition.checked>old.checked && edition.global.cap>0 && edition.coins.rows.length && edition.radar.rows.length))throw Error('Stale feed')
   updated=edition
   for(const k of edition.failed){
    if(old[k]?.at>edition[k]?.at)updated[k]=old[k]
   }
  }catch{console.warn('Using public market endpoints')}
 }
 updated ||= await collect(old)
 if(bucket)try{await bucket.put(key,JSON.stringify(updated))}catch{console.warn('Snapshot write unavailable')}
 console.log('Edition refreshed',updated.checked,updated.global.at,updated.coins.at,'Retained sources',updated.failed.join(',')||'none')
 return updated
}
export default {
 async fetch(req,env={}){
  const path=new URL(req.url).pathname
  if(path==='/api/edition'){
   if(!cached||Date.now()-cached.checked>=600000){
    running ||= refresh(env.BUCKET).finally(()=>{running=null})
    cached=await running
   }
   return Response.json(cached,{headers:{'cache-control':'public, max-age=60'}})
  }
  const file=assets[path==='/'?'/index.html':path]
  if(!file)return new Response('Page unavailable',{status:404})
  const [type,content]=file
  return new Response(Uint8Array.from(atob(content),c=>c.charCodeAt(0)),{headers:{
   'content-type':type,'cache-control':path.startsWith('/assets/')?'public,max-age=86400':'no-cache',
   'content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'"
  }})
 }
}
