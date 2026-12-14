import './build.mjs'
import {createServer} from 'node:http'
const {default:worker}=await import('../dist/daily/index.mjs')
const port=Number(process.env.PORT||3811)
createServer(async(req,res)=>{
 const response=await worker.fetch(new Request('http://localhost:'+port+req.url))
 res.writeHead(response.status,Object.fromEntries(response.headers))
 res.end(Buffer.from(await response.arrayBuffer()))
}).listen(port,'127.0.0.1',()=>console.log('Daily Gecko on http://127.0.0.1:'+port))
