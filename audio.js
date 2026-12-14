// Original four-stroke synthesis. This self-contained function also runs
// inside the audio worklet, independently of the graphics frame rate.
function makeMotor(rate){
 const tau=2*Math.PI,dt=1/rate
 const pipe=new Float32Array(Math.ceil(rate*.02))
 let cursor=0,phase=0,whistle=0,cycle=0,rpm=950,load=0,amp=0,boost=0
 let exhaust=0,body=0,dc=0,air=0,gravel=0,tyre=0,slow=0,burst=0,lastEvent=0
 let strength=1,seed=717
 const pulse=[1,.82,1.08,.72,.96,1.13,.76,.93,1.07,.88,.95,.81,1,.77,1.06,.91]
 const approach=seconds=>1-Math.exp(-dt/seconds)
 const rev=approach(.038),attack=approach(.024),release=approach(.065),fade=approach(.012)
 const spool=approach(.22),pop=1-approach(.034),bass=approach(.0011),highpass=approach(.006)
 const gust=approach(.00037),rubber=approach(.00012),road=approach(.0024)
 return function render(out,p){
  if(!p||(!p.on&&amp<.00001)){out.fill(0);return}
  if(p.event!==lastEvent){lastEvent=p.event;burst=p.pop}
  const delay=Math.round(rate*p.pipe),n=p.cyl
  const cutoff=1-Math.exp(-tau*(670+2100*p.load+1100*p.rpm/p.limit)*dt)
  for(let i=0;i<out.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const noise=seed/2147483648-1
   rpm+=(p.rpm-rpm)*rev
   load+=(p.load-load)*(p.load>load?attack:release)
   amp+=(p.on-amp)*fade
   const speed=rpm/p.limit
   boost+=(load*speed-boost)*spool
   phase+=rpm*n*dt/120
   if(phase>=1){
    phase-=1;cycle=(cycle+1)%n
    strength=pulse[cycle]+noise*(.045+.09*(1-load))
   }
   // Combustion pulse followed by the lower-pressure exhaust stroke.
   const crank=(cycle+phase)*tau/n
   const fire=strength*(Math.exp(-phase*15)-.34*Math.exp(-phase*3))
   const bank=Math.sin(crank*n*.5)*.13+Math.sin(crank*2)*.10+Math.sin(crank)*.045
   const induction=Math.sin(phase*tau+.32*Math.sin(crank*2))*.18
   const impulse=(fire*1.65+bank+induction)*(.34+.84*load+.19*speed)
   burst*=pop
   const gas=impulse+noise*(burst+.025+load*.095)
   const echo=pipe[(cursor+pipe.length-delay)%pipe.length]
   exhaust+=(gas+.43*echo-exhaust)*cutoff
   pipe[cursor]=exhaust;cursor=(cursor+1)%pipe.length
   body+=(exhaust-body)*bass
   dc+=(body-dc)*highpass
   air+=(noise-air)*gust
   gravel+=(noise-gravel)*road
   tyre+=(noise-tyre)*rubber
   slow+=(tyre-slow)*gust
   whistle+=dt*(440+2450*boost)
   if(whistle>1)whistle-=1
   const turbo=p.turbo*boost*(.021*Math.sin(tau*whistle)+.17*(1-load)*(tyre-air))
   const surface=(air-gravel)*p.wind+gravel*p.rough+(tyre-slow)*p.skid
   const mix=.64*(exhaust-dc)+.64*(body-dc)+turbo+surface
   out[i]=amp*.68*Math.tanh(mix*1.45)
  }
 }
}
function createRaceAudio(){
 // Cylinders, idle, redline, exhaust reflection time and turbo intensity.
 const cars=[[10,1050,8700,.0042,0],[6,850,7300,.0061,1],[8,810,7100,.0076,.8],
 [6,950,9100,.005,0],[8,1100,9400,.0038,0],[8,930,8400,.0054,1],
 [6,890,7800,.0068,1],[12,830,7400,.0063,.55],[16,780,6800,.0081,1],[8,1020,8800,.0047,1]]
 const ratios=[.235,.364,.494,.622,.748,.874,1]
 let ctx,node,state,cut=0,lastLoad=0,event=0,gear=1,enabled=preferences.vrSound!=='off'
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
  const [cyl,idle,limit,pipe,turbo]=cars[selected]
  const throttle=!!(keys.KeyW||keys.ArrowUp),brake=!!(keys.KeyS||keys.ArrowDown)
  const speed=v/fleet[selected][2],rough=Math.abs(x)>.92
  const before=gear
  if(speed>=ratios[gear-1]&&gear<7)gear++
  else if(gear>1&&speed<ratios[gear-2]*.86)gear--
  const shifting=before!==gear
  if(shifting)cut=now+(gear>before?95:65)
  const load=throttle&&!brake&&now>=cut?1:0
  const lift=lastLoad&&!load&&speed>.27
  const pop=shifting?.84:lift?.53:0
  if(pop)event++
  lastLoad=load
  const launch=now<start&&load?.59+.045*Math.sin(now*.031):load?.31:0
  const rpm=Math.max(idle+34*Math.sin(now*.015),limit*launch,
   limit*Math.min(1,speed/ratios[gear-1]))*(now<cut&&gear<before?1.06:1)
  state={on:enabled&&!document.hidden&&!finish?1:0,cyl,limit,pipe,turbo,rpm,gear,load,pop,event,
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
