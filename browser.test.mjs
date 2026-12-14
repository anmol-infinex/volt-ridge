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
