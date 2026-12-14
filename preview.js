import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import http from 'node:http'
import './build.js'
let db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_rooms.sql','utf8'))
export const DB={prepare:q=>({bind:(...a)=>({first:()=>db.prepare(q).get(...a),run:()=>db.prepare(q).run(...a)})})}
let worker=(await import('./dist/server/index.js')).default
if(!process.env.TEST)http.createServer(async(req,res)=>{
try{let b='';for await(let c of req)b+=c
let r=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:b||undefined}),{DB})
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(3000,'127.0.0.1')
