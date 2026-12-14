// Keep the game playable when browser storage is blocked or full.
const preferences = new Proxy(Object.create(null), {
  get(cache, key) {
    if (key in cache) return cache[key]
    try { return window.localStorage[key] } catch { return undefined }
  },
  set(cache, key, value) {
    cache[key] = String(value)
    try { window.localStorage[key] = value } catch {}
    return true
  }
})
window.fleet=[
['Lamborghini', '#ffbe00',84,25.5,1.63,1.12,.06,.89,.23],
['BMW','#3986ff',79,28,1.78,1.35,.15,.93,.29],
['Mercedes-AMG','#b7cfdb',82,27,1.66,1.22,.34,.86,.26],
['Porsche','#6eed3d',80,27,1.86,1.29,-.11,.85,.36],
['Ferrari','#f31b22',85,25.4,1.6,1.16,-.14,.92,0],
['McLaren','#ff6410',83,26,1.72,1.14,-.18,.81,.14],
['Nissan','#f4f4ee',81,29,1.55,1.35,.05,1.01,.22],
['Aston Martin','#008975',82,26.5,1.75,1.24,.29,.91,.19],
['Bugatti','#3529e6',85,28,1.48,1.19,.01,.89,.12],
['Koenigsegg','#b462ff',84,26,1.68,1.13,-.21,.95,.34]]
let selected=+preferences.vrCar||0,choice=0,spin=1,turning=false
if(!fleet[selected])selected=0
function badge(){document.querySelector('#pick').innerHTML='<i style="background:'+fleet[selected][1]+'"></i>'+fleet[selected][0]+' <small>Garage ›</small>'}
function garage(){
g.clearRect(0,0,cv.width,cv.height);choice=selected;spin=.91;document.body.className='garage'
function update(){
let s=fleet[choice]
$('#brand').textContent=s[0];$('#brand').style.borderColor=s[1]
$('#counter').textContent=String(choice+1).padStart(2,'0')+' / 10   ·   '+(window.vr?'3D GARAGE':'LITE GARAGE')
$('#stats').textContent=Math.round(s[2]*3.6)+' KM/H    •    LAUNCH '+Math.round(s[3]/.29)+'    •    HANDLING '+Math.round(s[4]/.0186)
$('#confirm').textContent='Select '+s[0]
if(!window.vr){cv.width=800;cv.height=450;car(400,355,420,s[1])}
}
$('#next').onclick=()=>{choice=(choice+1)%10;update()}
$('#prev').onclick=()=>{choice=(choice+9)%10;update()}
$('#confirm').onclick=()=>{preferences.vrCar=selected=choice;document.body.className='';badge()}
$('#close').onclick=()=>document.body.className=''
update()
let lastSpin=performance.now();function preview(){if(!document.body.classList.contains('garage')||!window.vr)return
vr.render(472,0,0,0,choice,[],spin);const nowSpin=performance.now();if(!turning&&window.vrMotion)spin+=Math.min(150,nowSpin-lastSpin)*.00022;lastSpin=nowSpin;requestAnimationFrame(preview)}
preview()}
let view=document.querySelector('#world')
view.onpointerdown=e=>{turning=true;view.setPointerCapture(e.pointerId)}
view.onpointermove=e=>{if(turning)spin+=e.movementX*.01}
view.onlostpointercapture=()=>turning=false
badge()
function race3d(now,steer){
const rivals=opponents()
const place=1+rivals.filter(p=>p.finish||p.d>d).length
// Keep nearby ghost cars in the scene even while the two bodies overlap.
const others=rivals.filter(p=>p.z>=d-4&&p.z<d+230).map(p=>({...p,d:p.z}))
window.vrBrake=!!(keys.KeyS||keys.ArrowDown);window.gridReady=now>=start;vr.render(d,x,v,steer,selected,others)
let W=Math.round(900*innerWidth/innerHeight),C=W/2,yellow='#ffda32',bg='#06101edb'
if(cv.width!==W||cv.height!==900){cv.width=W;cv.height=900}
g.clearRect(0,0,W,900);fx(W,C,now,steer)
for(let p of others)if(p.u>-1&&p.u<1&&p.y>-1&&p.y<1&&(window.viewMode!==2||p.d>d+1.1)){let a=C+p.u*C,b=450-450*p.y;rect(bg,a-59,b-22,118,26);txt(p.name,a,b-3,17)}
rect(bg,18,18,Math.min(230,W*.36),85)
txt(online?'P'+place+' / '+room.players.length:'TIME TRIAL',31,56,Math.min(W*.052,36),yellow,'left')
txt(clock(now-start),31,86,25,'white','left')
if(W>670){rect(bg,C-148,18,296,63);txt('KAZE GP    /    LAP 1 • 1',C,58,28);rect(yellow,C-148,77,296*d/3600,4)}
let a=W>850?W-142:C,b=W>850?815:690
rect(bg,a-118,b-61,236,116);txt(Math.round(v*3.6),a-18,b+9,70);txt('KM/H',a+68,b+7,23,yellow)
const dash=window.raceAudio?.dash,gear=dash?.gear||1,rpm=dash?Math.min(20,Math.round(20*dash.rpm/dash.limit)):1
for(let i=0;i<20;i++)rect(i>=rpm?'#ffffff3d':i>16?'#ff482a':yellow,a-99+10*i,b+19,8,7)
txt('G'+gear,a+68,b-23,24,yellow)
if(W>850){
rect(bg,22,704,210,171);g.beginPath()
for(let i=0;i<=3600;i+=24){let p=vr.point(i);g.lineTo(87+p.x*.115,768+p.z*.115)}
g.lineWidth=4;g.strokeStyle='#fff';g.stroke()
for(const rival of rivals){
 let q=vr.point(rival.d)
 g.fillStyle=fleet[rival.car||0][1];g.beginPath();g.arc(87+q.x*.115,768+q.z*.115,5,0,7);g.fill();g.strokeStyle='white';g.lineWidth=1;g.stroke()
}
let p=vr.point(d);g.fillStyle=yellow;g.beginPath();g.arc(87+p.x*.115,768+p.z*.115,7,0,7);g.fill()
txt(Math.floor(d)+' / 3600 M',124,862,20)}
if(Math.abs(x)>.92)txt('OFF TRACK',C,185,42,yellow)
if(now<start+600||finish){rect(bg,C-110,228,220,138);txt(finish?'FINISH':now<start?Math.ceil((start-now)/1000):'GO!',C,335,finish?64:108,yellow)}
}
window.vrLow=preferences.vrDetail==='low'
window.vrMotion=preferences.vrMotion!=='off'&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches&&!preferences.vrMotion)
window.viewMode=Number(preferences.camera)||0
const camNames=['CHASE','LOW','HOOD']
function camLabel(){document.querySelector('#cam').textContent='C  /  '+camNames[window.viewMode]}
function changeView(){window.viewMode=(window.viewMode+1)%3;preferences.camera=window.viewMode;camLabel()}
document.querySelector('#cam').onclick=changeView
camLabel()
function fx(W,C,now,steer){
 let f=window.vrFx;if(!f)return
 let {lamps,brake,speed,sun}=f,motion=window.vrMotion
 let glow=(x,y,r,color)=>{let l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(.28,color.slice(0,7)+'38');l.addColorStop(1,color.slice(0,7)+'00');g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2)}
 g.save()
 let dark=g.createRadialGradient(C,430,180,C,430,Math.hypot(C,470))
 dark.addColorStop(0,'#02051500');dark.addColorStop(.66,'#04132914');dark.addColorStop(1,'#00061491');g.fillStyle=dark;g.fillRect(0,0,W,900)
 g.globalCompositeOperation='screen'
 if(sun[2]<1&&sun[2]>0&&Math.abs(sun[0])<1.15){
 let sx=C*(1+sun[0]),sy=450*(1-sun[1])
 g.globalAlpha=Math.max(0,1-Math.abs(sun[0]))*.75
 glow(sx,sy,370,'#ff84218c')
 if(!f.gpu&&sy<444&&Math.abs(sun[0])<.63){
 g.save();g.translate(sx,487);g.scale(.6,1.35);g.globalAlpha=.29*(1-Math.abs(sun[0])/.63);glow(0,0,205,'#ffb575c0');g.restore()}
 if(motion&&!window.vrLow){for(let k of [.35,.77,1.38,1.79])glow(sx+(C-sx)*k,sy+(450-sy)*k,k*28,'#ffa65428')}}
 g.globalAlpha=1
 if(window.viewMode!==2)for(let [u,y,z] of lamps){
 if(z>1)continue
 let a=(1+u)*C,b=(1-y)*450
 g.globalAlpha=brake?.95:.44;glow(a,b,brake?96:46,'#ff1002bc')
 if(brake){g.save();g.translate(a,b+96);g.scale(1.36,.28);g.globalAlpha=.46;glow(0,0,99,'#ff120080');g.restore()}}
 if(motion&&speed>.52&&!window.vrLow){
 g.globalAlpha=(speed-.52)*.42
 let focus=C+f.sway*44
 for(let i=0;i<58;i++){
 let q=(i*.618033+now*.00045)%1,r=.52+q*.58,a=focus+(i%2?-1:1)*C*r,b=406+Math.sin(i*987)*r*510
 let len=(speed-.5)*(.1+i%5*.035)
 g.beginPath();g.moveTo(a,b);g.lineTo(a+(a-focus)*len,b+(b-406)*len)
 g.lineWidth=.5+(i%3)*.44;g.strokeStyle=i%3?'#e5f0ff':'#ffba63';g.stroke()}}
 g.restore()
}
