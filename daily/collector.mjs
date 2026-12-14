// Private provider reads run only in the owner's dedicated Cloudflare Worker.
// Neither request parameters nor visitor headers are passed to the providers.
import { collect } from './feed.mjs'
import seed from './edition.json'
const key='edition-v1'
let pending,local
async function refresh(env){
 let latest=local||seed
 const saved=await env.EDITION.get(key,'json')
 if(saved?.checked>latest.checked)latest=saved
 if(Date.now()-latest.checked<600000)return latest
 if(!env.COINGECKO_API_KEY)throw Error('Missing feed configuration')
 const edition=await collect(latest,async (source,url)=>{
  const target=new URL(url)
  const headers={accept:'application/json','user-agent':'DailyGecko/1.0'}
  if(target.hostname==='api.coingecko.com'||target.hostname==='api.geckoterminal.com'){
   if(target.hostname==='api.geckoterminal.com')target.pathname=target.pathname.replace(/^\/api\/v2\//,'/api/v3/onchain/')
   target.hostname='pro-api.coingecko.com'
   headers['x-cg-pro-api-key']=env.COINGECKO_API_KEY
  }else if(target.hostname!=='raw.githubusercontent.com')throw Error('Unexpected provider')
  const response=await fetch(target,{headers,redirect:'manual',signal:AbortSignal.timeout(6500)})
  if(!response.ok)throw Error(String(response.status))
  return response.json()
 })
 await env.EDITION.put(key,JSON.stringify(edition))
 return edition
}
export default {
 async fetch(req,env){
  if(req.method!=='GET'||new URL(req.url).pathname!=='/edition')return new Response(null,{status:404})
  if(!local||Date.now()-local.checked>=600000){
   pending ||= refresh(env).finally(()=>{pending=null})
   try{local=await pending}catch{return new Response('Feed unavailable',{status:503})}
  }
  return Response.json(local,{headers:{'cache-control':'public,max-age=90'}})
 }
}
