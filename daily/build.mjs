import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
const out=resolve(process.argv[2]||'dist/daily/index.mjs')
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8')
const assets={}
for(const name of ['index.html','app.js','paper.css','edition.json',...fs.readdirSync('assets').map(n=>'assets/'+n)]){
 const type={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp',woff2:'font/woff2',txt:'text/plain'}[name.split('.').pop()]
 assets['/'+name]=[type,fs.readFileSync(name).toString('base64')]
}
const sources=['../src/dashboard/site/identity.mjs','../src/dashboard/site/exit-evidence.mjs','feed.mjs']
 .map(p=>read(p).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
fs.mkdirSync(dirname(out),{recursive:true})
fs.writeFileSync(out,`const assets=${JSON.stringify(assets)}
const seed=${read('edition.json')}
${sources}
${read('worker.mjs')}`)
console.log(out,fs.statSync(out).size)
