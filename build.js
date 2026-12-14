import {gzipSync} from 'node:zlib'
import fs from 'node:fs'
const read=f=>fs.readFileSync(f)
let assets={}
for(let [f,t] of Object.entries({'index.html':'text/html; charset=utf-8','garage.js':'text/javascript','audio.js':'text/javascript','race.js':'text/javascript','engine.js':'text/javascript','gp.webp':'image/webp','trees.webp':'image/webp','sky.webp':'image/webp','title.woff2':'font/woff2'}))assets[f==='index.html'?'/':'/'+f]=[t,(f.endsWith('.js')?gzipSync(read(f)):read(f)).toString('base64'),f.endsWith('.js')]
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+read('server.js'))
for(let d of ['drizzle'])fs.cpSync(d,'dist/'+d,{recursive:true})
