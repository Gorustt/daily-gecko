import {readFile,writeFile} from 'node:fs/promises'
import {collect} from './feed.mjs'
const path=new URL('edition.json',import.meta.url)
const previous=JSON.parse(await readFile(path))
const now=await collect(previous)
console.log('Retained earlier reads',now.failed)
for(const [k,v] of Object.entries(now)) if(v.at)console.log(k,new Date(v.at),v.rows?.length||v.cap||v.pools)
if(now.checked>previous.checked && now.failed.length<7)await writeFile(path,JSON.stringify(now)+'\n')
