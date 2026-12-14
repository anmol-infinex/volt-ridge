import {DB} from './preview.js'
import assert from 'node:assert/strict'
const worker=(await import('./dist/server/index.js')).default
let code
async function call(i,action,d=0){return (await worker.fetch(new Request('https://test/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,key:'a'+String(i).padStart(31,'0'),action,car:i,name:'Racer'+i,d,v:80,x:.3})}),{DB})).json()}
code=(await call(0,'create')).code
let a=await Promise.all(Array.from({length:9},(_,i)=>call(i+1,'join')))
assert.equal(Math.max(...a.map(r=>r.players.length)),10)
assert.match((await call(10,'join')).error,/full/)
assert.equal((await call(2,'start')).start,0)
let start=(await call(0,'start')).start
assert.ok(start>0)
assert.ok((await call(0,'tick',3600)).error)
Date.now=()=>start+50000
let ticks=await Promise.all(a.map((_,i)=>call(i+1,'tick',2000+i)))
let out=await call(0,'tick',3600)
assert.equal(out.players[0].finish,start+50000)
assert.equal(out.players[9].d,2008)
assert.deepEqual(out.players.map(p=>p.car),[0,1,2,3,4,5,6,7,8,9])
assert.ok(ticks.every(t=>t.start===start))
console.log('10 drivers, capacity, start, progress, finish passed')
