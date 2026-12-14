import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const nodes={}
function setup(storage){
 const ctx={crypto,URLSearchParams,location:{search:''},performance,AbortSignal,
 document:{body:{},querySelector:s=>nodes[s]??={value:'',style:{},innerHTML:'',getContext:()=>({})},querySelectorAll:()=>[]},
 history:{replaceState(){}},clearTimeout,addEventListener(){},requestAnimationFrame(){}}
 ctx.window=ctx
 Object.defineProperty(ctx,'localStorage',{get:storage})
 vm.createContext(ctx)
 for(const file of ['garage.js','race.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx)
 return ctx
}
const memory={}
const ctx=setup(()=>memory)
let resolve
ctx.fetch=()=>new Promise(r=>resolve=r)
ctx.form(false)
nodes['#driver'].value='Driver'
const pending=nodes.form.onsubmit({preventDefault(){}})
nodes['#help'].onclick()

resolve({ok:true,json:async()=>({me:0,players:[],now:Date.now()+60000,code:'ABCDEF'})})
await pending
assert.equal(vm.runInContext('online',ctx),false)
assert.equal(vm.runInContext('offset',ctx),0)
const blocked=setup(()=>{throw Error('Storage blocked')})
blocked.changeView()
blocked.solo()
assert(vm.runInContext('run',blocked))
console.log('Cancelled lobby and disabled storage passed')

// Drive the real render list with nine rivals, including an overlapping car.
let time=0,visible
const field={me:0,now:0,players:Array.from({length:10},(_,i)=>({
 name:'Driver'+i,car:i,d:200+(i-1)*2,v:50,x:0,t:0
}))}
Object.assign(ctx,{field,performance:{now:()=>time},innerWidth:1280,innerHeight:720,
 vr:{render(...args){visible=args[5]},point:()=>({x:0,z:0})}})
const run=code=>vm.runInContext(code,ctx)
run('Object.setPrototypeOf(g,new Proxy({},{get:()=>()=>{}}));room=field;online=true;begin(0);x=0')
let previous,frames=0
for(let frame=0;frame<600;frame++){
 time=frame*1000/60
 ctx.time=time
 if(frame%8===0){
  field.now=time
  run('stamp=time')
  for(const [i,p] of field.players.entries()){
   if(frame%48===0 && frame>0)continue // duplicate
   if(frame>120 && frame<160)continue // delayed updates
   p.t=time;p.d=200+(i-1)*2+time*.05;p.x=Math.sin(time/500)*.35
  }
 }
 run('d=200+time*.05;race3d(time,0)')
 assert.equal(visible.length,9)
 for(const [j,p] of visible.entries()){
  assert.equal(p.car,j+1)
  if(previous){
   const step=p.d-previous[j].d
   assert(step>.7&&step<1,'stalled or jumped at '+frame)
   assert(Math.abs(p.x-previous[j].x)<.12)
  }
 }
 previous=visible;frames++
}
const leader=field.players[1]
leader.t=field.now=time;leader.v=0;leader.d=695
run('d=697')
run('stamp=time')
for(let j=0;j<180;j++){time+=1000/60;ctx.race3d(time,0)}
assert(Math.abs(visible[0].d-695)<.1)
leader.left=1
ctx.race3d(time,0)
assert.equal(visible.length,8)
console.log(frames,'frames with nine rivals, overlap, jitter, braking and exit passed')
