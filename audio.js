// Original V10 synthesis. Two banks of five cylinders fire over two turns.
// Measured relative peaks in the Ferrari 2000 and FW25 clips guided the
// harmonic levels. These tables contain only generated sine waves.
function makeMotor(rate){
 const tau=2*Math.PI,dt=1/rate
 const size=4096,mask=size-1
 const race=new Float32Array(size),idle=new Float32Array(size)
 // Partial indices count half crank orders. 5 = one bank, 10 = both.
 const weights=[0,.068,.091,.061,.12,1,.15,.058,.081,.052,.324,.047,.062,.048,.043,.152,.034,.018,.061,.024,.079,.022,.021,.013,.013,.048,.012,.012,.015,.008,.031]
 for(let i=0;i<size;i++){
  const a=tau*i/size
  for(let k=1;k<weights.length;k++){
   const wave=Math.sin(k*a+1.6*Math.sin(k*4.1))
   race[i]+=wave*weights[k]
   idle[i]+=wave*(k===2?.31:k===4?.40:k===8?.24:k===10?.35:weights[k]*.36)
  }
 }
 let phase=0,rpm=3600,load=0,amp=0,seed=717,lastEvent=0,burst=0
 let air=0,gravel=0,tyre=0,slow=0,wobble=0,reflection=0,gearPhase=0
 const echo=new Float32Array(Math.ceil(rate*.022))
 let cursor=0
 const approach=seconds=>1-Math.exp(-dt/seconds)
 const rev=approach(.025),attack=approach(.012),release=approach(.024),fade=approach(.012)
 const pop=1-approach(.026),gust=approach(.00037),rubber=approach(.00012),road=approach(.0024)
 const flutter=approach(.006)
 return function render(out,p){
  if(!p||(!p.on&&amp<.00001)){out.fill(0);return}
  if(p.event!==lastEvent){lastEvent=p.event;burst=p.pop}
  for(let i=0;i<out.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const noise=seed/2147483648-1
   wobble+=(noise-wobble)*flutter
   rpm+=(p.rpm-rpm)*rev
   load+=(p.load-load)*(p.load>load?attack:release)
   amp+=(p.on-amp)*fade
   const high=Math.max(0,Math.min(1,(rpm-4200)/8000))
   phase+=size*rpm*dt/120*(1+wobble*(.18-.14*high))
   if(phase>=size)phase-=size
   const k=phase|0,j=(k+1)&mask,t=phase-k
   const scream=race[k]+(race[j]-race[k])*t
   const rumble=idle[k]+(idle[j]-idle[k])*t
   const blend=high*(.68+.32*load)
   const tone=rumble+(scream-rumble)*blend
   burst*=pop
   air+=(noise-air)*gust
   gravel+=(noise-gravel)*road
   tyre+=(noise-tyre)*rubber
   slow+=(tyre-slow)*gust
   const surface=(air-gravel)*p.wind+gravel*p.rough+(tyre-slow)*p.skid
   const combustion=tone*(.115+.095*high+.24*load)*(1+wobble*.85)
   const gas=combustion+tyre*(.06+.115*load+burst)+gravel*burst*2
   reflection+=.35*(echo[cursor]-reflection)
   echo[cursor]=gas+.19*reflection
   cursor=(cursor+1)%echo.length
   gearPhase+=dt*(260+p.speed*2270)
   if(gearPhase>=1)gearPhase-=1
   const gearbox=Math.sin(tau*gearPhase)*p.speed*(.033-.021*load)
   out[i]=amp*.69*Math.tanh(gas+.22*reflection+gearbox+surface)
  }
 }
}
function createRaceAudio(){
 const limit=18000,idle=3600
 const ratios=[.34,.45,.56,.68,.79,.90,1]
 let ctx,node,state,cut=0,down=false,lastLoad=0,event=0,gear=1,enabled=preferences.vrSound!=='off'
 function send(){
  if(node?.port)node.port.postMessage(state)
 }
 function updateButtons(){
  for(const button of document.querySelectorAll('[data-audio]')){
   button.setAttribute('aria-pressed',String(enabled))
   button.title=enabled?'Mute (M)':'Enable sound (M)'
   button.querySelector('.waves').setAttribute('d',enabled?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6')
   button.onclick=toggle
  }
 }
 async function unlock(){
  if(!enabled)return
  try{
   if(ctx){if(ctx.state==='suspended')await ctx.resume();return}
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   ctx=new Audio({latencyHint:'interactive'})
   await ctx.resume()
   if(ctx.audioWorklet){
    const code=makeMotor.toString()+`
    class Motor extends AudioWorkletProcessor{
     constructor(){super();this.render=makeMotor(sampleRate);this.port.onmessage=e=>this.state=e.data}
     process(inputs,outputs){this.render(outputs[0][0],this.state);return true}
    }
    registerProcessor('motor',Motor)`
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    try{
     await ctx.audioWorklet.addModule(url)
     node=new AudioWorkletNode(ctx,'motor',{numberOfInputs:0,outputChannelCount:[1]})
    }catch{ /* Older browsers can use the main-thread mixer below. */ }
    finally{URL.revokeObjectURL(url)}
   }
   if(!node){
    const render=makeMotor(ctx.sampleRate)
    node=ctx.createScriptProcessor(1024,0,1)
    node.onaudioprocess=e=>render(e.outputBuffer.getChannelData(0),state)
   }
   node.connect(ctx.destination);send()
  }catch(error){console.warn('Engine audio unavailable',error);ctx?.close();ctx=node=null}
 }
 function toggle(){
  enabled=!enabled;preferences.vrSound=enabled?'on':'off';updateButtons()
  if(enabled)unlock()
  else stop()
 }
 function stop(){if(state){state.on=0;send()}}
 function reset(){gear=1;cut=lastLoad=0;state=null;unlock()}
 function drive(now,steer){
  const throttle=!!(keys.KeyW||keys.ArrowUp),brake=!!(keys.KeyS||keys.ArrowDown)
  const speed=v/fleet[selected][2],rough=Math.abs(x)>.92
  const before=gear
  if(speed>=ratios[gear-1]&&gear<7)gear++
  else if(gear>1&&speed<ratios[gear-2]*.86)gear--
  const shifting=before!==gear
  if(shifting){down=gear<before;cut=now+(down?86:54)}
  const load=now<cut?(down?.94:0):throttle&&!brake?1:0
  const lift=lastLoad&&!load&&speed>.27
  const pop=shifting?(down?.51:.68):lift?.43:0
  if(pop)event++
  lastLoad=load
  const revving=now<start&&load
  const launch=revving?.68+.052*Math.sin(now*.043):load&&gear===1?.43:0
  const limiter=speed>.997&&load?.012*(1+Math.sin(now*.09)):0
  const rpm=Math.min(limit,Math.max(idle+85*Math.sin(now*.021)+42*Math.sin(now*.039),
   limit*launch,limit*speed/ratios[gear-1]*(now<cut&&down?1.08:1)))*(1-limiter)
  state={on:enabled&&!document.hidden&&!finish?1:0,speed,limit,rpm,gear,load,pop,event,
   wind:.36*speed*speed,rough:rough?speed*3.8:0,
   skid:rough?0:Math.min(.41,speed*(brake?.42:0)+Math.abs(steer)*Math.max(0,speed-.53)*.64)}
  send()
 }
 updateButtons()
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(run)unlock()})
 window.addEventListener('pagehide',stop)
 return {drive,reset,stop,toggle,unlock,get dash(){return state}}
}
window.raceAudio=createRaceAudio()
