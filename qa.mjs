import {DB} from './preview.js'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
let worker=(await import('./dist/server/index.js')).default
let time=Date.now(),code,origin='https://volt-ridge.anmol-infinex.workers.dev'
Date.now=()=>time
const call=async(i,action,extra={})=>(await worker.fetch(new Request(origin+'/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,key:i.toString(16).padStart(32,'0'),name:'QA'+i,car:i,d:0,x:0,v:0,...extra})}),{DB})).json()
for(let file of ['index.html','engine.js','race.js','audio.js','garage.js','gp.webp','sky.webp','trees.webp','title.woff2','robots.txt','sitemap.xml','404']){
 let r=await worker.fetch(new Request(origin+'/'+(file==='index.html'?'':file)),{DB})
 assert.equal(r.status,file==='404'?404:200)
 let b=Buffer.from(await r.arrayBuffer())
 if(file==='robots.txt'||file==='sitemap.xml')assert(b.includes(origin))
 else if(file!=='404')assert((r.headers.get('Content-Encoding')?gunzipSync(b):b).equals(fs.readFileSync(file)))
}
console.log('Assets, gzip, sitemap, robots, 404 passed')
assert((await call(0,'create',{name:'   '})).error)
code=(await call(0,'create')).code
assert((await call(1,'join',{code:'invalid'})).error)
await call(1,'join')
await call(2,'join')
assert.equal((await call(0,'leave')).players.length,2)
assert.equal((await call(1,'poll')).me,0)
time+=22000;await call(2,'poll');time+=9000
assert.equal((await call(2,'poll')).me,0)
assert((await call(1,'start')).error)
await call(2,'leave');assert((await call(3,'join')).error)
console.log('Host migration, stale lobby cleanup, closed rooms passed')
code=(await call(0,'create')).code
let peers=Array.from({length:10},(_,i)=>i)
await Promise.all(peers.slice(1).map(i=>call(i,'join')))
assert.equal((await call(1,'join')).players.length,10)
assert((await call(10,'join')).error)
assert.equal((await call(1,'start')).start,0)
let {start}=await call(0,'start')
assert.ok(start>time)
assert((await call(11,'join')).error)
assert((await call(0,'tick',{d:100})).error)
assert((await call(9,'tick',{v:120})).error)
assert((await call(0,'tick',{x:4})).error)
assert((await call(12,'tick')).error)
time=start
let n=0
for(let j=0;j<=300;j++){
 time=start+j*200
 let rows=await Promise.all(peers.map(i=>call(i,'tick',{d:Math.min(3600,j*(15-i*.3)),v:75-i*1.5,x:Math.sin(j*.1)*.7})))
 for(let [i,r] of rows.entries()){assert.equal(r.me,i);assert.equal(r.start,start);assert.equal(r.players.length,10);assert.equal(r.players[i].car,i);n++}
}
let r=await call(0,'poll')
assert(r.players.every((p,i)=>p.finish&&(!i||p.finish>r.players[i-1].finish)))
assert((await call(2,'tick',{d:240})).error)
assert.equal((await call(1,'tick',{d:3600})).players[1].finish,r.players[1].finish)
console.log(n,'multiplayer updates, finish order and duplicate finishes passed')
code=(await call(0,'create')).code;await call(1,'join');await call(0,'start');await call(1,'leave')
assert.equal((await call(0,'poll')).players[1].left,1)
assert((await call(1,'tick')).error)
console.log('Mid-race exits passed')
const el=()=>({dataset:{},style:{},getContext:()=>({clearRect(){}}),setPointerCapture(){},classList:{contains(){return false}},innerHTML:''})
let nodes={},buttons=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].map(k=>({...el(),dataset:{k}}))
let env={Date,URLSearchParams,crypto,location:{search:''},document:{body:el(),querySelector:k=>nodes[k]??=el(),querySelectorAll:()=>buttons},history:{replaceState(){}},performance:{now:()=>time},localStorage:{},requestAnimationFrame(){},clearTimeout,addEventListener(){},vr:{bend:d=>.5*Math.sin(d/100)}}
env.window=env;vm.createContext(env)
const run=s=>vm.runInContext(s,env)
for(let file of ['garage.js','race.js'])run(fs.readFileSync(file,'utf8'))
run('race3d=()=>{};garage()')
for(let i of peers){assert.equal(run('choice'),i);nodes['#next'].onclick()}
nodes['#prev'].onclick();nodes['#confirm'].onclick();assert.equal(env.localStorage.vrCar,9)
run('solo()');time+=3100
buttons[2].onpointerdown({pointerId:1});buttons[0].onpointerdown({pointerId:2})
for(let i=0;i<10;i++){time+=50;run('frame(Date.now())')}
assert(run('x<0&&v>0'));buttons[2].onpointercancel();buttons[0].onpointerup()
let v=run('v');buttons[3].onpointerdown({pointerId:3});time+=100;run('frame(Date.now())');assert(run('v')<v);buttons[3].onlostpointercapture()
run("onkeydown({key:'Escape'})");assert(!run('run'))
for(let i of peers){
 run('selected='+i+';solo();onkeydown({code:"KeyW"})')
 for(let j=0;j<1900&&run('run');j++){time+=100;run('frame(Date.now())')}
 assert.equal(run('d'),3600);assert(env.localStorage['gp'+i]>0);assert(nodes.main.innerHTML.includes('Race again'))
}
console.log('Virtual garage, pointer controls, keyboard, replay, all ten full solo distances and personal bests passed')
