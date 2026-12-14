const $=s=>document.querySelector(s),m=$('main'),menu=m.innerHTML,cv=$('#hud'),g=cv.getContext('2d'),keys={},key=crypto.randomUUID().replaceAll('-','')
let room=null,online=false,run=false,offset=0,d=0,x=0,v=0,start=0,last=0,finish=0,engine,gain,active=false,timer,session=0,stamp=0,halfRTT=0
const clock=t=>(Math.max(0,t)/1000).toFixed(2)+' s',back='<button onclick="home()">Back to menu</button>'
function panel(html){m.className='panel';m.innerHTML=html+'<div id=error role=alert></div>';m.scrollTop=0}
function home(){$('#display').disabled=false;
if(online&&room&&!finish)api('leave').catch(()=>{})
session++;failures=0;onblur();clearTimeout(timer);room=null;run=online=false;document.body.className='';m.className='';m.innerHTML=menu;badge()
if(gain)gain.gain.value=0
history.replaceState(null,'','/')
}
$('#quit').onclick=home
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#full').hidden=true}}
if(!document.fullscreenEnabled)$('#full').style.display='none'
$('#sound').onclick=()=>{
if(!engine){let ac=new AudioContext();engine=ac.createOscillator();gain=ac.createGain();gain.gain.value=0;engine.type='sawtooth';engine.connect(gain).connect(ac.destination);engine.start()}
active=!active;$('#waves').setAttribute('d',active?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6')}
$('#help').onclick=()=>{if(online){alert('Use WASD or arrow keys to drive. Hold GO on mobile.');return}session++;panel('<h2>Controls</h2><p>W / ↑ &nbsp; Accelerate<br>S / ↓ &nbsp; Brake<br>A D / ← → &nbsp; Steer<br>C &nbsp; Switch camera<br>Esc &nbsp; Leave race</p><p>On touchscreens hold GO while steering. Stay on the asphalt and steer into bends to keep your speed. Ghost cars can pass through each other. Fastest across 3.6 km wins.</p>'+back)}
function form(join,code=''){
panel('<h2>'+(join?'Join':'Create')+' room</h2><form><label>Driver name<input id=driver maxlength=14 pattern="[a-zA-Z0-9 _\\-]+" required placeholder="Your nickname"></label>'+(join?'<label>Room code<input id=code required maxlength=6 placeholder="6 characters"></label>':'')+'<button class=primary>'+(join?'Join race':'Open lobby')+'</button></form>'+back)
$('#driver').value=preferences.driver||'';if(join)$('#code').value=code
$('form').onsubmit=async e=>{e.preventDefault();let name=$('#driver').value.trim();if(!name){$('#error').textContent='Enter a driver name';return}let s=++session;preferences.driver=name;$('.primary').disabled=true
try{let a=await api(join?'join':'create',{name:preferences.driver,code:$('#code')?.value.toUpperCase()});if(session!==s)return;online=true;room=a;lobby();sync()}catch(e){if(session===s&&$('#error')){$('#error').textContent=e.message;$('.primary').disabled=false}}}}
async function api(action,extra={}){
const requestSession=session
let sent=Date.now(),res=await fetch('/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,car:selected,code:room?.code,...extra}),signal:AbortSignal.timeout(6000)})
let a
try { a=await res.json() } catch { throw Error('Room service unavailable. Please try again.') }
if(!a||(!res.ok&&!a.error))throw Error('Room service unavailable. Please try again.')
if(a.error)throw Error(a.error)
if(requestSession===session&&!run&&action!=='leave')offset=a.now-(sent+Date.now())/2
return a}
function lobby(){$('#display').disabled=true;
panel('<small>Room code</small><h2>'+room.code+'</h2><button id=invite>Copy invite link</button><p id=count></p><ol></ol><div id=host></div>'+back)
$('#invite').onclick=async()=>{let link=location.origin+'/?room='+room.code;try{await navigator.clipboard.writeText(link);$('#invite').textContent='Link copied'}catch{prompt('Copy invite',link)}}
list()}
function list(){
if(!room||!$('ol'))return
$('#count').textContent=room.players.length+' / 10 drivers'
$('ol').innerHTML=room.players.map((p,i)=>'<li><span>'+(i===room.me?'YOU ':'')+(i===0?'HOST':'')+'</span>'+p.name+' · '+fleet[p.car||0][0]+'</li>').join('')
$('#host').innerHTML=room.me===0?'<button class=primary onclick="launch()">Start race</button>':'<p>Waiting for the host to start…</p>'}
async function launch(){let s=session;try{let a=await api('start');if(session===s&&!run&&a.start){room=a;begin(a.start)}}catch(e){if($('#error'))$('#error').textContent=e.message}}
let failures=0
function grid(i,n){return n<=2?(i?0.36:-0.36):((i%5)-Math.min(4,n-1)/2)*.38}
function inactive(p){return !!p.left||room.now-p.t>15000}
function gridGap(i){return Math.floor(i/5)*6*Math.max(0,1-d/120)}
// Race slots are stable once the grid locks. Keep display state separate
// from server positions, which still determine the official finish order.
const tracks=new Map()
function opponents(){
 const time=performance.now(),cars=[]
 if(!online)return cars
 room.players.forEach((p,i)=>{
  if(i===room.me||(!p.finish&&inactive(p)))return
  let s=tracks.get(i)
  if(!s){
   s={t:-Infinity,frame:time}
   tracks.set(i,s)
  }
  if(p.t>s.t||(!s.finished&&p.finish)){
   const lane=p.d||p.v?p.x:grid(i,room.players.length)
   const interval=(p.t-s.t)/1000
   s.side=interval>.04&&interval<1?Math.max(-1.8,Math.min(1.8,(lane-s.lane)/interval)):0
   s.lane=lane
   s.t=p.t
   s.distance=p.d
   s.speed=p.finish?0:p.v
   s.finished=!!p.finish
   // Anchor each unique sample once. Duplicate polls must not reset its age.
   s.received=stamp-Math.max(0,room.now-p.t)-halfRTT
  }
  const age=Math.max(0,(time-s.received)/1000)
  const dt=Math.max(0,(time-s.frame)/1000)
  s.frame=time
  // Coast through short gaps, then ease to rest on a lost connection.
  const horizon=Math.min(age,.8)+.4*(1-Math.exp(-Math.max(0,age-.8)/.4))
  const target=Math.min(3600,s.distance+s.speed*horizon)
  const lane=Math.max(-1.32,Math.min(1.32,s.lane+s.side*Math.min(age,.12)))
  if(s.d===undefined){
   s.d=target;s.x=lane
  }else{
   const speed=s.speed*Math.exp(-Math.max(0,age-.8)/.4)
   const correction=Math.max(-Math.max(3,speed*.65),Math.min(32,(target-s.d-speed*dt)*5))
   s.d=Math.min(3600,s.d+(speed+correction)*Math.min(dt,.1))
   s.x+=(lane-s.x)*(1-Math.exp(-12*dt))
  }
  cars.push({...p,i,d:s.d,x:s.x,z:s.d+gridGap(room.me)-gridGap(i)})
 })
 return cars
}
async function sync(){
const sentAt=performance.now()
let s=session,action=run?'tick':'poll'
try{let a=await api(action,{d,v,x});if(session!==s)return
if(run&&!a.start){timer=setTimeout(sync,0);return}
failures=0;room=a;stamp=performance.now()
halfRTT=Math.min(300,(stamp-sentAt)/2)
if(!run&&a.start)begin(a.start)
else if(!run)list()
if(finish&&a.players[a.me]?.finish){results();if(a.players.every(p=>p.finish||inactive(p)))return}
}catch(e){if(session!==s)return;if(++failures>=4){home();panel('<h2>Disconnected</h2><p>Could not reach the room. Please reconnect.</p>'+back);return}}
timer=setTimeout(sync,run&&!finish?Math.max(16,120-(performance.now()-sentAt)):850)}
function solo(){offset=0;begin(Date.now()+3000)}
function begin(t){tracks.clear();stamp=performance.now();onblur();start=t;d=v=finish=0;x=online?grid(room.me,room.players.length):0;run=true;document.body.className='racing';last=performance.now();requestAnimationFrame(frame)}
window.addEventListener('pagehide',()=>{if(online&&room&&!finish)navigator.sendBeacon('/sync',new Blob([JSON.stringify({action:'leave',code:room.code,key})],{type:'application/json'}))})
function results(){
document.body.className='';if(gain)gain.gain.value=0
if(!online){run=false;preferences['gp'+selected]=Math.min(+preferences['gp'+selected]||Infinity,finish-start)
panel('<small>Time trial · Kaze GP</small><h2>'+clock(finish-start)+'</h2><p>Personal best &nbsp; '+clock(+preferences['gp'+selected])+'</p><button class=primary onclick="solo()">Race again</button>'+back);return}
let places=room.players.slice().sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.d-a.d)
panel('<h2>Finish order</h2><ol>'+places.map(p=>'<li><span>'+(p.finish?clock(p.finish-start):inactive(p)?'DNF':Math.floor(p.d)+' m')+'</span>'+p.name+'</li>').join('')+'</ol>'+back)}
onkeydown=e=>{if(!run)return;if(e.code==='KeyC'&&!e.repeat)return changeView();if(e.key==='Escape')return home();if(e.code.startsWith('Arrow'))e.preventDefault();keys[e.code]=1}
onkeyup=e=>keys[e.code]=0
onblur=()=>Object.keys(keys).forEach(k=>keys[k]=0)
for(let b of document.querySelectorAll('[data-k]')){
b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1}
b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys[b.dataset.k]=0}
const bend=z=>window.vr?vr.bend(z):Math.sin(z/86)*.64+Math.sin(z/47)*.38
function frame(t){
if(!run||finish)return
let dt=Math.max(0,Math.min(.25,(t-last)/1000)),now=Date.now()+offset,steer=+(keys.ArrowRight||keys.KeyD||0)-(keys.ArrowLeft||keys.KeyA||0)
last=t
let remaining=Math.min(dt,(now-start)/1000);while(remaining>0){dt=Math.min(.02,remaining);remaining-=dt;
let off=Math.abs(x)>.92
v=Math.max(0,Math.min(fleet[selected][2],v+dt*((keys.KeyW||keys.ArrowUp?fleet[selected][3]:0)-5-v*.14-(keys.KeyS||keys.ArrowDown?45:0)-(off&&v>23?56:0))))
x=Math.max(-1.32,Math.min(1.32,x+dt*(steer*fleet[selected][4]*Math.min(v/10,1)-bend(d)*v*v/5400)))
d=Math.min(3600,d+dt*v)
if(d===3600){remaining=0;finish=now;if(gain)gain.gain.value=0;if(!online){results();return}}}
if(gain){gain.gain.value=active&&!finish?.03:0;engine.frequency.value=42+v*1.8}
if(window.vr)race3d(now,steer);else draw(now,steer)
if(!finish)requestAnimationFrame(frame)}
const sin=Math.sin,abs=Math.abs
function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function poly(c,...p){g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fill()}
function txt(s,x,y,n,c='#fff',a='center'){g.fillStyle=c;g.textAlign=a;g.font=n+'px speed';g.fillText(s,x,y)}
function car(X,Y,w,c,rot=0){
g.save();g.translate(X,Y);g.scale(w/200,w/200);g.rotate(rot)
g.fillStyle='#0009';g.beginPath();g.ellipse(0,0,112,13,0,0,7);g.fill()
for(let a of [-90,64])rect('#090d15',a,-49,26,51)
let paint=g.createLinearGradient(0,-104,0,0);['#ffe6c2',c,'#410e19',c,'#080f18'].forEach((v,i)=>paint.addColorStop(i/4,v))
poly(paint,-96,-12,-101,-54,-90,-68,-75,-70,-56,-98,-38,-102,38,-102,56,-98,75,-70,90,-68,101,-54,96,-12,64,-4,-64,-4)
poly('#172836',-68,-71,-52,-95,52,-95,68,-71)
poly('#577082',-55,-91,52,-94,56,-87,-60,-81)
for(let a of [-68,60])rect('#131827',a,-80,8,21)
rect('#060c16',-105,-84,210,9);rect('#9d9fa9',-105,-84,210,2)
rect('#101018',-95,-56,190,26);rect('#ece6ca',-22,-45,44,15);txt('VOLT',0,-33,14,'#151a22')
for(let a of [-80,-56,56,80]){g.shadowColor='red';g.shadowBlur=14;g.strokeStyle='#ff3425';g.lineWidth=6;g.beginPath();g.arc(a,-43,8,0,7);g.stroke();g.shadowBlur=0;rect('#ffe0ad',a-5,-51,10,2)}
poly('#10141e',-84,-15,-52,-21,52,-21,84,-15,70,-4,-70,-4)
for(let a of [-69,54])rect('#89939d',a,-16,15,8)
g.restore()}
function draw(now,steer){
let W=900*innerWidth/innerHeight,H=900,C=W/2,h=364,R=Math.min(530,W*.57),yellow='#ffdc30'
if(cv.width!==Math.round(W)||cv.height!==H){cv.width=Math.round(W);cv.height=H}
let sky=g.createLinearGradient(0,0,0,h)
;['#064674','#56b4cb','#ffb579','#ffda98'].forEach((c,i)=>sky.addColorStop(i/3,c))
rect(sky,0,0,W,h+2)
let sun=C+W*.17-sin(d/330)*90
g.fillStyle='#fff5ce';g.shadowColor='#ffe264';g.shadowBlur=65;g.beginPath();g.arc(sun,242,47,0,7);g.fill();g.shadowBlur=0
for(let k=0;k<3;k++){
let top=i=>{let u=i+sin(d/170)*135+k*311;return 219+k*57+sin(u*.009)*39+sin(u*.023)*17+sin(u*.116)*5+sin(u*2)*4}
for(let i=0;i<W;i+=8){let j=top(i),l=top(i+8);poly(['#97788a','#475771','#213c50'][k],i-1,j,i+8,l,i+8,h+3,i-1,h+3)
if(k===0&&l<210)poly('#ffd7ad99',i,j,i+8,l,i-4,l+22)}}
let heading=0,curve=0,centers=[]
for(let i=0;i<=400;i++){centers.push(curve);heading+=bend(d+i)*.00049;curve+=heading}
function point(z){let f=9/(z+9);return [C+(centers[Math.max(0,Math.floor(z))]-x)*R*f,h+380*f,R*f]}
let prev=point(400)
for(let i=399;i>=-3;i--){
let [a,b,r]=point(i),[A,B,L]=prev,seg=Math.floor(d+i),alt=Math.floor(seg/4)%2
function strip(c,l,u){poly(c,A+L*l,B-1,A+L*u,B-1,a+r*u,b,a+r*l,b)}
rect(alt?'#365346':'#324f43',0,B-1,W,b-B+2)
strip(alt?'#f6ddba':'#cc3330',-1.09,1.09);strip(alt?'#404555':'#424757',-1,1)
for(let s of [-1,1]){
strip('#f7edd7',s*.95,s*.98)
strip('#171f3024',s*.56,s*.69)
if(seg%10<5)strip('#ffecce',s*.316,s*.333)
}
if(seg===3600)for(let j=-10;j<10;j++)strip(j%2?'white':'#111',j/10,(j+1)/10)
prev=[a,b,r]}
for(let i=330;i>=-2;i--){
let z=Math.floor(d)+i-d,[a,b,r]=point(z),n=Math.floor(d)+i
for(let s of [-1,1]){
let u=a+s*r*(1.6+abs(sin(n))*1.3)
if(n%5===0){let t=r*(1.4+abs(sin(n*42))*1.8)
rect('#18232b',u-.035*r,b-t*.6,.07*r,t*.6)
for(let k=0;k<4;k++){let y=b-t*(.12+k*.18),w=t*(.2-.03*k);poly(n%3?'#102e33':'#193b3b',u-w,y,u,y-t*.37,u+w,y)}}
u=a+s*r*1.19
if(n%8===0){rect('#202a37',u-r*.019,b-r*.29,r*.038,r*.29);rect('#ffbd55',u-r*.025,b-r*.28,r*.05,.065*r)}
if(n%22===0&&abs(bend(n))>.42&&s*bend(n)<0){rect('#101925',u-r*.12,b-r*.55,r*.24,r*.25);for(let j=0;j<2;j++){let l=u+j*s*r*.09;poly(yellow,l,b-r*.52,l-s*.08*r,b-r*.425,l,b-r*.33,l+s*r*.05,b-r*.33,l-s*.03*r,b-r*.425,l+s*r*.05,b-r*.52)}}}
if(n===3600){for(let s of [-1,1])rect('#161824',a+r*s*1.1-r*.04,b-r,r*.08,r);rect('#131627',a-r*1.2,b-r,2.4*r,.25*r);txt(n?'FINISH':'VOLT RIDGE',a,b-.8*r,.21*r,yellow)}}
let pos=1
if(online){
let rivals=opponents().sort((a,b)=>b.z-a.z)
for(let p of rivals){let gap=p.z-d
if(p.d>d||p.finish)pos++
if(gap< -3||gap>230)continue
let [a,b,r]=point(gap);a+=p.x*r;car(a,b,.48*r,fleet[p.car||0][1]);txt(p.name,a,b-.29*r-6,Math.max(16,r*.055),yellow)}}
car(C,744,.48*R,fleet[selected][1],steer*.035)
rect('#031423b5',0,0,W,96)
txt(online?'P'+pos+' / '+room.players.length:'TIME TRIAL',22,44,Math.min(34,W*.064),yellow,'left')
txt(clock(now-start),22,78,27,'white','left')
txt(Math.floor(d)+' / 3600 M',C+18,64,Math.min(36,W*.055))
rect('#fff4',0,96,W,6);rect(yellow,0,96,W*d/3600,6)
txt(Math.round(v*3.6)+' KM/H',C,805,43,yellow)
if(abs(x)>.92)txt('OFF ROAD',C,195,36,yellow)
if(now<start+700)rect('#07151fec',C-94,209,188,152);if(now<start+700)txt(now<start?Math.ceil((start-now)/1000):'GO!',C,338,135,yellow)
if(finish)txt('FINISH',C,338,100,yellow)}
let invite=new URLSearchParams(location.search).get('room')
if(invite)form(true,invite)

$('#display').onclick=()=>{
 if(online)return
 session++
 let low=window.vrLow,move=window.vrMotion
 panel('<small>VOLT RIDGE</small><h2>Graphics</h2><p id=renderer></p><button id=detail></button><button id=motion></button><p>Ultra enables higher resolution and dynamic shadows on supported GPUs. Performance reduces rendering load.</p><button class=primary id=apply>Apply settings</button>'+back)
 function describe(){
 $('#renderer').textContent=window.vr?.gpu?'WebGL 2 · Hardware rendering':window.vr?'Software 3D · GPU effects unavailable':'Lite mode'
 $('#detail').textContent='Quality  /  '+(low?'Performance':'Ultra')
 $('#motion').textContent='Motion  /  '+(move?'Dynamic':'Reduced')}
 $('#detail').onclick=()=>{low=!low;describe()}
 $('#motion').onclick=()=>{move=!move;describe()}
 $('#apply').onclick=()=>{preferences.vrDetail=low?'low':'high';preferences.vrMotion=move?'on':'off';window.vrMotion=move;if(low!==window.vrLow)location.reload();else home()}
 describe()}
