import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync('audio.js','utf8')
const env={window:null,document:{querySelectorAll:()=>[],addEventListener(){}},
 preferences:{},addEventListener(){},keys:{},start:1000,finish:0,x:0,v:0,run:true}
env.window=env
vm.createContext(env)
vm.runInContext(fs.readFileSync('garage.js','utf8').split('let selected')[0],env)
vm.runInContext(source,env)
const audio=env.raceAudio
for(const rate of [44100,48000]){
 for(let i=0;i<10;i++){
  const render=env.makeMotor(rate),buffer=new Float32Array(rate/60)
  env.selected=i;audio.reset()
  let peak=0,power=0,shifts=0,prev=1
  for(let frame=0;frame<540;frame++){
   env.keys.KeyW=frame>=25&&frame<420
   env.keys.KeyS=frame>=420
   env.x=frame>440?1:0
   env.v=env.fleet[i][2]*Math.max(0,Math.min(1,(frame-60)/350,(540-frame)/120))
   audio.drive(frame*1000/60,0)
   const state=audio.dash
   if(state.gear>prev){assert(state.pop>0);shifts++}
   prev=state.gear
   render(buffer,state)
   for(const sample of buffer){peak=Math.max(peak,Math.abs(sample));power+=sample*sample}
  }
  assert.equal(shifts,6)
  const rms=Math.sqrt(power/(540*buffer.length))
  assert(peak<.7&&rms>.04&&rms<.4)
  audio.toggle()
  render(new Float32Array(rate/2),audio.dash)
  render(buffer,audio.dash)
  assert(buffer.every(x=>x===0))
  audio.toggle()
  console.log(rate,env.fleet[i][0], 'peak',peak.toFixed(2),'RMS',rms.toFixed(3))
 }
}

// At 15,600 rpm each bank of five fires 650 times per second.
// Check that the bright octave remains audible below the dominant peak.
const motor=env.makeMotor(48000)
const settings={on:1,event:0,pop:0,load:1,speed:.8,rpm:15600,wind:0,rough:0,skid:0}
motor(new Float32Array(24000),settings)
const samples=new Float32Array(4800)
motor(samples,settings)
function magnitude(hz){
 let a=0,b=0
 for(let i=0;i<samples.length;i++){
  const angle=2*Math.PI*i*hz/48000
  a+=samples[i]*Math.sin(angle);b+=samples[i]*Math.cos(angle)
 }
 return Math.hypot(a,b)/samples.length
}
const primary=magnitude(650),octave=magnitude(1300)
const db=20*Math.log10(octave/primary)
console.log('650 Hz primary, 1300 Hz octave dB',db.toFixed(1))
assert(primary>.08&&primary>10*magnitude(500))
assert(db>-14&&db< -6)
