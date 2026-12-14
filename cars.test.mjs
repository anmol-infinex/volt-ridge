import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const canvas=()=>({getContext(type){
 if(type==='webgl2')return null
 const data=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 return new Proxy({getImageData:(x,y,w,h)=>data(w,h),createImageData:data,
 createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
 {get:(o,k)=>o[k]||(()=>{})})}})
const fleet=vm.runInNewContext(fs.readFileSync('garage.js','utf8').split('window.fleet=')[1].split('let selected')[0].replaceAll("'",'"'))
for(const vrLow of [true,false]){
 const window={fleet,vrLow,vrMotion:true,gridReady:true},world=canvas()
 let t=0
 vm.runInNewContext(fs.readFileSync('engine.js','utf8'),{window,console,AbortController,performance:{now:()=>t},Image:class{},document:{createElement:canvas,querySelector:()=>world},innerWidth:200,innerHeight:120,devicePixelRatio:1})
 assert(window.vr)
 for(let id=0;id<10;id++){
 window.vr.render(472,0,0,0,id,[],.91)
 for(let j=0;j<4;j++){
 t+=16;window.vrBrake=j===3;window.viewMode=j%3
 let rivals=fleet.map((_,i)=>({i,car:i,d:12+i*6+j,x:.2-j*.02}))
 window.vr.render(1+j,.1,40+j,1,id,rivals)
 assert.equal(window.vrFx.brake,j===3)
 assert(Number.isFinite(window.vrFx.sway))
 assert(rivals.every(r=>Number.isFinite(r.u+r.y)))
 }}
 console.log(vrLow?'Performance':'Ultra','garage, steering, braking, three cameras and opponent rendering passed')
}
