import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {sin,cos,PI,abs,min,max}=Math,vec=(...a)=>new T.Vector3(...a),tau=PI*2
let seed=7
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function tex(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
const mats={},mat=c=>typeof c==='object'?c:(mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.75})),flat=c=>new T.MeshBasicMaterial({color:c}),metal=(color,metalness=.65,roughness=.23)=>new T.MeshStandardMaterial({color,metalness,roughness})
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
function mesh(parent,geo,material,x=0,y=0,z=0){let o=new T.Mesh(geo,mat(material));o.position.set(x,y,z);parent.add(o);return o}
function box(p,c,x,y,z,w,h,l){let a=mesh(p,cube,c,x,y,z);a.scale.set(w,h,l);return a}
function batch(group){
 let by=new Map()
 for(let a of [...group.children])if(a.isMesh){a.updateMatrix();let ar=by.get(a.material)||[];ar.push(a.geometry.clone().applyMatrix4(a.matrix));by.set(a.material,ar);group.remove(a)}
 for(let [m,geos] of by){if(!m.map)for(let geo of geos)geo.deleteAttribute("uv");mesh(group,mergeGeometries(geos),m)}
}
function banner(word,bg='#121922',fg='#ffda23'){
return new T.MeshBasicMaterial({map:tex(1024,128,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.font='italic 1000 94px Arial';c.textAlign='center';c.fillText(word,512,96,968)})})}
let black=metal(0x101319,.32,.35),glass=metal(0x23364a,.67,.095),chrome=metal(0x93999f),lamp=flat(0xff1928),white=flat(0xfffff0)
let shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex(128,128,c=>{let g=c.createRadialGradient(64,64,14,64,64,64);g.addColorStop(0,'#000f');g.addColorStop(.6,'#000b');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})})
// Windscreen base, roof length, glazing width, rear rake and overall proportions.
const shapes=[
 [-1.19,.63,.609,1.55,1.025,1.04],[-.91,.79,.686,1.36,.976,1.056],
 [-.76,.52,.647,1.47,.993,1.082],[-1.01,.51,.629,1.805,.975,.982],
 [-1.15,.54,.61,1.54,1.009,1.023],[-1.23,.56,.584,1.6,1,.997],
 [-.94,.85,.687,1.45,.986,1.06],[-.81,.57,.629,1.665,.994,1.051],
 [-1.04,.72,.634,1.84,1.04,1.028],[-1.16,.57,.6,1.45,1.019,1.026]]
function canopy(model,id,paint,h,roof,back){
 const [start,len,w,end]=shapes[id],a=roof-.215,b=a+len
 const sections=[[start,.693,.82],[start+.172,.815,.813],[a-.149,h-.066,w+.068],[a,h-.002,w],[a+len*.42,h+.021,w-.006],[b,h-.002,w],[b+.15,h-.053,w+.044],[end-.26,back+.055,.784],[end,back-.049,.84]]
 const spline=new T.CatmullRomCurve3(sections.map(p=>vec(...p))),N=window.vrLow?16:40
 const ranges=[[],[],[]],pts=[], rails=[[],[]]
 for(let i=0;i<=N;i++){
 let {x:z,y:top,z:r}=spline.getPoint(i/N),belt=.683+(back-.76)*max(0,z/end),base=.864+.023*cos(z*4)
 let half=[[base-.01,belt-.089],[base,belt+.016],[r+.044,top-.056],[r,top-.011],[r*.899,top+.003],[r*.69,top+.017],[0,top+.024]]
 let row=half.map(([x,y])=>[-x,y]).concat(half.slice(0,6).reverse())
 for(let [x,y] of row)pts.push(x,y,z)
 if(i)for(let j=0;j<12;j++){
 let k=(i-1)*13+j,e=min(j,11-j),side=e<2,frame=e===2||side&&z>b+.105||e>2&&z>a&&z<=b
 let band=frame?1:e===3||e===0?2:0
 ranges[band].push(k,k+13,k+1,k+1,k+13,k+14)}
 if(z>a-.17&&z<b+.17)for(let j of [0,1])rails[j].push(vec((2*j-1)*r*.886,top+.006,z))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ranges.flat());g.computeVertexNormals()
 ;[glass,paint,black].forEach((m,i)=>{m.side=T.DoubleSide;mesh(model,g.clone().setIndex(ranges[i]),m)})
 for(let r of rails)mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(r),12,.007,4),black)
 for(let s of [-1,1]){
 function line(m,r,...p){mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(s*x,y,z))),10,r,6),m)}
 line(paint,.023,[.849,.725,start+.052],[w+.071,h-.111,a-.204],[w,h-.015,a])
 if([1,2,3,6,7].includes(id))line(black,.024,[.88,.71,b-.22],[w+.032,h-.055,b-.099],[w,h-.018,b-.088])
 const mz=start+.329
 line(black,.018,[.841,.751,mz+.062],[.965,.794,mz],[1.051,.826,mz])
 for(let [m,y,zz,xr,yr,zr] of [[black,.834,0,.124,.058,.082],[paint,.853,-.011,.123,.052,.078],[chrome,.833,.069,.092,.036,.016]]){
 let mirror=mesh(model,new T.SphereGeometry(1,12,7),m,s*1.054,y,mz+zz);mirror.scale.set(xr,yr,zr);mirror.rotation.y=-s*.18}
 }
}
function fascia(model,id,paint,back,wing){
 const silver=metal(0x515966,.75,.27)
 for(let s of [-1,1]){
 function sweep(m,r,...p){mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(s*x,y,z))),12,r,6),m)}
 const round=id===3||id===8
 if(round){
 for(let j=0;j<(id===8?4:1);j++){
 let x=s*(id===8?.525+j*.093:.706),y=id===8?.477:.525
 for(let [m,r,z] of [[black,.117,-2.285],[chrome,.095,-2.301],[glass,.087,-2.314],[white,.053,-2.349]]){
 let o=mesh(model,new T.SphereGeometry(1,14,8),m,x,y,z);o.scale.set(r*(id===8?.41:1),r*(id===8?.47:1.06),r*.84);o.rotation.x=.5}
 if(id===3)mesh(model,new T.TorusGeometry(.096,.009,6,32),white,x,y,-2.356).rotation.x=.45}
 }else{
 let rise=[.142,.047,.095,0,.22,.177,.137,.059,0,.101][id]
 let trace=[[.405,.472,-2.343],[.59,.48,-2.336],[.814,.502,-2.322],[.898,.5+rise,-2.24+rise*.78]]
 sweep(black,.045,...trace)
 sweep(white,.013,...trace.map(([x,y,z])=>[x,y-.005,z-.044]))
 if([0,5,9].includes(id))sweep(white,.011,[.608,.48,-2.38],[.744,.54,-2.339],[.837,.558,-2.305])
 else for(let x of [.536,.704])sweep(white,.011,[x-.041,.512,-2.364],[x,.479,-2.38],[x+.05,.51,-2.353])
 }
 if(id===1){
 box(model,black,s*.185,.35,-2.354,.34,.304,.067)
 for(let j=0;j<6;j++)box(model,silver,s*(.045+j*.055),.351,-2.392,.012,.256,.014)
 }else{
 sweep(paint,.023,[.063,.165,-2.371],[.412,.175,-2.358],[.521,.379,-2.345],[.815,.411,-2.311])
 for(let j=0;j<5;j++)box(model,silver,s*(.041+j*.081),.299,-2.335,.013,.155,.014).rotation.z=s*.21
 }
 for(let j=0;j<3;j++)box(model,silver,s*.67,.25+.04*j,-2.347,.227,.01,.012)
 sweep(black,.023,[.938,.176,-2.102],[.913,.137,-2.288],[.626,.121,-2.394],[0,.12,-2.399])
 sweep(paint,.029,[.96,.361,2.132],[.787,.384,2.219],[.495,.412,2.229],[0,.409,2.225])
 sweep(silver,.012,[.9,.296,2.245],[.784,.157,2.277],[.403,.142,2.309])
 let pipes=[[.112],[.533,.741],[.583,.782],[.129],[.641],[.109],[.537,.754],[.612],[.103,.302],[.118]][id]
 for(let x of pipes){
 let r=pipes.length>1?.083:.099
 mesh(model,new T.TorusGeometry(r,.013,6,24),chrome,s*x,.267,2.303)
 mesh(model,new T.CircleGeometry(r,24),black,s*x,.267,2.301)
 mesh(model,new T.CylinderGeometry(r,r,.12,24),silver,s*x,.267,2.236).rotation.x=PI/2}
 if(wing){
 sweep(black,.024,[0,back+wing,1.995],[.66,back+wing+.007,1.995],[1.01,back+wing+.037,2.019])
 box(model,black,s*.565,back+wing*.45,1.92,.036,wing+.099,.156).rotation.x=.24
 box(model,black,s*1.011,back+wing+.023,1.92,.022,.122,.352).rotation.x=-.19
 box(model,paint,s*1.024,back+wing+.054,1.92,.007,.013,.301).rotation.x=-.19}
 }
 if(wing)box(model,black,0,back+wing,1.91,2.028,.036,.222).rotation.x=-.125
 else box(model,paint,0,back-.037,2.123,1.839,.042,.145).rotation.x=-.16
}
// Sample the body across sculpted longitudinal sections. Each edge follows the wheel openings.
function coach(model,id,paint,back){
 let coupe=[1,2,6,7].includes(id),rounded=[3,4,7,8].includes(id)
 let shoulders=[.93,.97,.94,.91,.96,.94,.995,.93,.985,.958][id]
 let station=[[-2.31,rounded?.73:.844,.46],[-2.22,.926,coupe?.67:.537],[-1.97,.987,coupe?.784:.663],[-1.43,1.032,coupe?.9:.814],[-1,.976,coupe?.84:.764],[-.39,shoulders,.735],[.15,shoulders,.726],[.76,.993,back-.068],[1.36,1.065,back+.037],[1.8,1.038,back],[2.075,.997,back-.045],[2.17,.938,back-.09]]
 let curve=new T.CatmullRomCurve3(station.map(a=>vec(...a))),pts=[],index=[],strips=[[],[]],lines=[[],[]],n=window.vrLow?42:76
 for(let i=0;i<=n;i++){
 let {x:z,y:w,z:h}=curve.getPoint(i/n),q=min(abs(z+1.42),abs(z-1.37))
 let arch=q<.405?.365+Math.sqrt(.405**2-q*q):.155
 let low=max(.149,arch),mid=low+(h-low)*.58,lip=low+(h-low)*.88
 let shoulder=max(h,low+.028)
 let section=[[.94,low],[1.0,low+.012],[1.006,mid],[1.009,lip],[.989,shoulder-.014],[.95,shoulder+.012],[.88,shoulder+.022],[.775,shoulder+.008],[.636,shoulder-.028],[.42,shoulder-.038],[.19,shoulder-.03],[0,shoulder-.025]]
 let all=section.map(([x,y])=>[-x,y]).concat(section.slice(0,-1).reverse())
 for(let [x,y] of all)pts.push(x*w,y,z)
 let k=all.length
 if(i)for(let j=0;j<k-1;j++){let a=(i-1)*k+j;index.push(a,a+k,a+1,a+1,a+k,a+k+1)}
 if(i===0||i===n)for(let j=1;j<k-1;j++){let a=i*k;index.push(a,a+j+(i?1:0),a+j+(i?0:1))}
 for(let j of [0,1]){let side=2*j-1
 if(z>-.934&&z<.91)strips[j].push(vec(side*w*1.012,lip,z))
 if(z>-2.14&&z<-.96)lines[j].push(vec(side*w*.62,shoulder-.018,z))}
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(index);geo.computeVertexNormals();paint.side=T.DoubleSide;mesh(model,geo,paint)
 for(let line of strips)mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(line),10,.006,4,false),black)
 for(let line of lines)mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(line),10,.009,5,false),paint)
}
function detail(model,id,paint,h,roof,back,wing){
 const trim=metal(0x313945,.8,.29)
 const pearl=flat(0xffb794)
 function tube(col,r,...pts){return mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>vec(...p))),pts.length*3,r,5,false),col)}
 for(let s of [-1,1]){
 let line=(mat,r,...p)=>tube(mat,r,...p.map(([x,y,z])=>[x*s,y,z]))
 line(black,.019,[.94,.213,-.94],[.977,.212,-.62],[.99,.194,.35],[1.027,.279,.893])
 line(paint,.014,[.956,.203,-.91],[.988,.198,-.44],[1.005,.187,.46],[1.034,.264,.895])
 line(black,.012,[.944,.225,-.812],[.984,.407,-.842],[.967,.664,-.893])
 let l=back-.24
 if([4,6,9].includes(id)){
 for(let k of [.53,.76]){mesh(model,new T.TorusGeometry(.082,.018,7,28),trim,s*k,l-.028,2.211);mesh(model,new T.TorusGeometry(.058,.006,5,24),pearl,s*k,l-.028,2.226)}
 }else{
 let points=id===0?[[.37,l-.03,2.226],[.52,l+.038,2.23],[.75,l+.039,2.226],[.86,l+.073,2.221]]:
 id===1?[[.423,l+.014,2.23],[.795,l+.026,2.23],[.848,l-.043,2.23],[.644,l-.064,2.23]]:
 id===5?[[.33,l-.042,2.23],[.51,l+.041,2.23],[.82,l+.048,2.23],[.856,l-.062,2.23]]:
 [[.37,l+.011,2.224],[.65,l+.018,2.224],[.812,l+.045,2.224],[.862,l-.014,2.224]]
 line(lamp,.025,...points);line(pearl,.006,...points.map(([a,b,c])=>[a,b,c+.024]))
 if(!id)line(lamp,.016,[.554,l+.04,2.23],[.638,l-.04,2.23],[.842,l-.059,2.23])
 }
 if(wing)line(trim,.013,[.334,back-.047,1.965],[.535,back+.054,1.903],[.563,back+wing,1.903])
 }
 box(model,black,0,back-.081,2.14,1.83,.031,.154)
 box(model,lamp,0,back-.12,2.198,.294,.014,.026)
 box(model,trim,0,.105,2.242,1.469,.022,.16)
}

function vehicle(id){
 let car=new T.Group(),model=new T.Group(),spec=window.fleet[id],paint=new T.MeshPhysicalMaterial({color:spec[1],roughness:.22,metalness:.38,clearcoat:1,clearcoatRoughness:.085,envMapIntensity:1.55}),[h,roof,back,wing]=spec.slice(5),wheels=[]
 car.add(model)
 let sh=mesh(car,plane,shade,0,.015,0);sh.rotation.x=-PI/2;sh.scale.set(3.65,6.8,1)
 coach(model,id,paint,back)
 if(!window.vrLow)detail(model,id,paint,h,roof,back,wing)
 canopy(model,id,paint,h,roof,back)
 fascia(model,id,paint,back,wing)
 car.scale.set(shapes[id][4],1,shapes[id][5])
 let plate=banner('VOLT  '+String(id+1).padStart(2,'0'),'#101620','#f0eee5')
let tag=mesh(model,plane,plate,0,back-.277,2.245);tag.scale.set(.435,.102,1)
if([0,4,5,9].includes(id))for(let i=0;i<6;i++)box(model,black,0,back+.077-i*.016,1.473+i*.076,1.05-i*.054,.024,.051).rotation.x=.22
for(let i=-7;i<=7;i++)box(model,black,i*.065,.354,2.204,.021,.077,.025).rotation.z=.28
for(let i of [-1,1]){
 if([0,3,4,5,8,9].includes(id)){
 let opening=id===8?[[.269,.38],[.315,.714],[.548,.859],[.648,.752],[.612,.512],[.483,.427]]:[[.245,.276],[.268,.653],[.569,.866],[.634,.823],[.477,.631],[.342,.348]]
 let edge=opening.map(([y,z])=>vec(i*(1.004+.047*(z-.276)),y,z))
 let inlet=new T.BufferGeometry().setFromPoints(edge)
 inlet.setIndex([0,1,2,0,2,4,2,3,4,0,4,5]);inlet.computeVertexNormals()
 mesh(model,inlet,black)
 mesh(model,new T.TubeGeometry(new T.CatmullRomCurve3(edge,true),18,.012,5,true),id===8?chrome:paint)
 for(let j=0;j<3;j++)box(model,0x373c45,i*1.026,.32+j*.034,.553+j*.045,.012,.009,.191)}
 box(model,black,i*.94,.195,.05,.058,.046,1.89)
 box(model,black,i*.961,.659,.25,.018,.023,.158)
 box(model,paint,i*.91,.378,2.143,.073,.045,.129)
 box(model,chrome,i*.87,.394,2.189,.109,.012,.023)
 for(let z of [-1.42,1.37]){
 let arch=mesh(model,new T.TorusGeometry(.397,.035,6,24,PI),black,i*1.005,.365,z)
 arch.rotation.y=PI/2}
}
box(model,black,0,.18,0,1.92,.13,4.4)
 box(model,black,0,.135,-2.16,1.95,.055,.45)
 box(model,black,0,.325,-2.311,1.57,.23,.035)
 box(model,black,0,back-.28,2.17,1.86,.26,.05)
 box(model,black,0,.255,2.15,1.75,.22,.18)
 for(let j=-4;j<=4;j++)box(model,black,j*.155,.119,2.17,.022,.084,.31)
 for(let side of [-1,1]){
  box(model,black,side*.815,.275,-2.245,.18,.124,.09)
  for(let j=0;j<3;j++)box(model,black,side*.72,.78,-1.36+.07*j,.15,.012,.027)
  box(model,black,side*.86,.257,2.154,.09,.034,.141)
 }
 if([2,3,5,8].includes(id))box(model,lamp,0,back-.216,2.206,1.78,.033,.015)
 for(let s of [-1,1]){
 box(model,black,s*.932,.162,0,.15,.083,2.12)
 box(model,paint,s*.89,.57,2.14,.12,.105,.124)
 if([4,6,9].includes(id)){
 for(let k of [.53,.76])mesh(model,new T.TorusGeometry(.076,.021,8,32),lamp,s*k,back-.268,2.213)
 }else{
 if(window.vrLow)box(model,lamp,s*.66,back-.23,2.214,.46,.048,.02).rotation.z=s*.14}
 for(let z of [-1.42,1.37]){
 let hub=new T.Group(),wh=new T.Group();hub.position.set(s*.878,.365,z);car.add(hub);hub.add(wh);hub.scale.z=1/shapes[id][5];wheels.push(hub)
 // The rotor spins with the rim. The caliper only follows steering.
 box(hub,0xe03113,s*.176,0,.148,.018,.164,.063)
 let tyre=new T.LatheGeometry([[-.14,.25],[-.14,.331],[-.134,.353],[-.115,.364],[-.086,.366],[.086,.366],[.115,.364],[.134,.353],[.14,.331],[.14,.25],[-.14,.25]].map(([u,r])=>new T.Vector2(r,u)),window.vrLow?24:44)
 mesh(wh,tyre,0x16181b).rotation.z=PI/2
 function disc(c,r,w,a){let o=mesh(wh,new T.CylinderGeometry(r,r,w,40),c,s*a,0,0);o.rotation.z=PI/2}
 disc(black,.273,.035,.142);disc(chrome,.202,.017,.162);disc(black,.09,.025,.17)

 let spokes=[5,7,9,5,5,6,6,10,8,7][id]
 for(let j=0;j<spokes;j++){let a=j*tau/spokes
 for(let offset of (id%3===0?[-.08,.08]:[0])){
 let q=a+offset
 box(wh,black,s*.187,.144*cos(q),.144*sin(q),.029,.248,.032).rotation.x=q+.15
 box(wh,chrome,s*.204,.15*cos(q),.15*sin(q),.008,.222,.009).rotation.x=q+.15}
 }
 if(!window.vrLow){
 for(let r of [.258,.275,.325])mesh(wh,new T.TorusGeometry(r,.007,4,36),r<.3?chrome:black,s*(r<.3?.19:.14),0,0).rotation.y=PI/2
 for(let i=0;i<5;i++){let a=i*tau/5;box(wh,chrome,s*.201,.064*cos(a),.064*sin(a),.019,.014,.014)}
 }
 disc(chrome,.051,.03,.203);batch(wh)
 }}
 batch(model)
 const stop=lamp.clone()
 model.children.forEach(o=>{if(o.material===lamp)o.material=stop})
 car.userData.stop=stop
 car.userData.body=model;car.userData.wheels=wheels
 car.traverse(o=>{if(o.isMesh&&o.material!==shade){o.castShadow=true;o.receiveShadow=true}})
 return car
}
function noise(base,road=false){let t=tex(1024,1024,(c,w,h)=>{
let im=c.createImageData(w,h)
for(let i=0;i<w*h;i++){let n=rand()*26-13+(road?sin(i%w*.055)*3:0);for(let j=0;j<3;j++)im.data[i*4+j]=base[j]+n;im.data[i*4+3]=255}c.putImageData(im,0,0)
if(road){
 for(let x of [195,320,702,827]){
 let g=c.createLinearGradient(x-53,0,x+53,0);g.addColorStop(0,'#08081200');g.addColorStop(.5,'#10101931');g.addColorStop(1,'#08081200')
 c.fillStyle=g;c.fillRect(x-53,0,106,h)}
 for(let j=0;j<150;j++){c.strokeStyle='rgba(12,11,20,.035)';c.lineWidth=1+rand()*3;c.beginPath();let x=rand()*w;c.moveTo(x,0);c.bezierCurveTo(x+20,350,x-15,800,x,1024);c.stroke()}
 for(let i=0;i<960;i++){c.fillStyle='rgba(8,12,18,.025)';let u=rand()*w;c.fillRect(u,rand()*h-200,rand()*3,rand()*750)}}
});return t}
function backdrop(){
 let t=tex(2048,1024,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,530);['#082145','#1d5995','#9aaad6','#ff9662'].forEach((v,i)=>g.addColorStop(i/3,v));c.fillStyle=g;c.fillRect(0,0,w,h)})
 t.mapping=T.EquirectangularReflectionMapping
 const img=new Image()
 img.onload=()=>{
 let c=t.image.getContext('2d')
 c.drawImage(img,0,76,2048,505)
 let gradient=c.createLinearGradient(0,76,0,195)
 gradient.addColorStop(0,'#082145');gradient.addColorStop(1,'#08214500');c.fillStyle=gradient;c.fillRect(0,76,2048,120)
 c.fillStyle='#252731';c.fillRect(0,581,2048,443)
 let edge=c.getImageData(0,76,2048,505),p=edge.data
 for(let j=0;j<505;j++)for(let i=0;i<48;i++)for(let k=0;k<3;k++){
 let a=(j*2048+i)*4+k,b=(j*2048+2047-i)*4+k,m=(p[a]+p[b])*.5
 p[a]=m+(p[a]-m)*i/48;p[b]=m+(p[b]-m)*i/48}
 c.putImageData(edge,0,76);t.needsUpdate=true;t.needsPMREMUpdate=true;t.loaded=true}
 img.src='/sky.webp';return t}
function init(){
let canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'}),renderer=gl?new T.WebGLRenderer({canvas,context:gl,antialias:true}):software(canvas)
const gpu=!!gl,low=window.vrLow
if(gpu){
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09
 renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap
}
let scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.07,830)
scene.background=scene.environment=backdrop();scene.environmentIntensity=1.18;scene.fog=new T.FogExp2(0xd79986,.0038)
scene.add(new T.HemisphereLight(0xd1ddff,0xd0a897,1.1))
let sun=new T.DirectionalLight(0xffc187,3.45);scene.add(sun,sun.target)
sun.castShadow=gpu&&!low
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:.2,far:165})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;sun.shadow.bias=-.00011
let fill=new T.DirectionalLight(0xc1e0ff,1.05);fill.position.set(5,9,4);scene.add(fill)
let brakeLight=new T.PointLight(0xff1c0c,0,3.6);scene.add(brakeLight)
let path=new T.CatmullRomCurve3([[0,0],[0,-245],[45,-350],[230,-380],[290,-289],[180,-168],[230,-80],[475,-195],[605,-165],[625,-40],[500,125],[350,160],[290,258],[430,335],[425,421],[278,490],[48,442],[-45,350],[0,190]].map(([a,b])=>vec(a,0,b)),true)
path.arcLengthDivisions=4000
let scale=3600/path.getLength()
path.points.forEach(p=>p.multiplyScalar(scale));path.updateArcLengths()
function point(d){return path.getPointAt((d%3600+3600)%3600/3600)}
function dir(d){return point(d+1).sub(point(d-1)).normalize()}
function angle(d){let u=dir(d);return Math.atan2(-u.x,-u.z)}
function pos(d,x,y=0){let a=angle(d);return point(d).add(vec(x*cos(a),y,-x*sin(a)))}
function place(o,d,x,y=0){o.position.copy(pos(d,x,y));o.rotation.set(0,angle(d),0);return o}
function ribbon(left,right,y,material,period=16){
 let vertices=[],uv=[],inds=[]
 for(let i=0;i<=1800;i++){let a=2*i;for(let k of [left,right])vertices.push(...pos(a,k,y).toArray())
 uv.push(0,a/period,1,a/period);if(i)inds.push(a-2,a-1,a,a,a-1,a+1)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(inds);geo.computeVertexNormals();geo.userData.track=true;mesh(scene,geo,material).receiveShadow=true
}
let grass=noise([94,116,60]);grass.repeat.set(140,140)
mesh(scene,new T.PlaneGeometry(3000,3000),new T.MeshLambertMaterial({map:grass}),0,-.055,0).rotation.x=-PI/2
let asphalt=noise([65,65,71],true)
ribbon(-8,8,0,new T.MeshStandardMaterial({map:asphalt,roughness:.57,bumpMap:gpu&&!low?asphalt:null,bumpScale:.025,metalness:.08}))
let kerb=new T.MeshLambertMaterial({map:tex(128,256,c=>{c.fillStyle='#fff';c.fillRect(0,0,128,256);c.fillStyle='#e42524';c.fillRect(0,0,128,128);for(let i=0;i<256;i+=8){c.fillStyle='#0002';c.fillRect(0,i,128,2)}})})
for(let s of [-1,1]){
 for(let [a,b,y,c] of [[7.75,7.98,.012,0xfafafa],[8,9.2,0,kerb],[9.2,11,0,0x217976],[11,13,0,0x696969]])ribbon(s===1?a:-b,s===1?b:-a,y,c,6)
}
let obj=new T.Object3D(),sets=new Map()
function instance(geo,material,d,x,y,w,h,l,tilt=0,color){
 let key=geo.uuid+material.uuid,ar=sets.get(key)||{geo,material,items:[]}
 place(obj,d,x,y);obj.rotateZ(tilt);obj.scale.set(w,h,l);obj.updateMatrix();ar.items.push([obj.matrix.clone(),color]);sets.set(key,ar)}
function block(c,...args){instance(cube,mat(c),...args)}
let lights=flat(0xff1623);let logo=banner('VOLT   //   RIDGE'),side=banner('VR   RACING','#db2025','#ffffff')
let crowd=new T.MeshLambertMaterial({map:tex(1024,512,c=>{c.fillStyle='#242d38';c.fillRect(0,0,1024,512);for(let j=0;j<26;j++)for(let i=0;i<90;i++){let x=i*11.5+rand()*5,y=j*20;c.fillStyle=['#acc9e1','#fb1923','#ffc73e','#17202e','#f6eee1','#4c82cc'][~~(rand()*6)];c.fillRect(x,y+6,9,11);c.fillStyle='#cb9578';c.fillRect(x+2,y,5,6)}})})
const foliage=tex(1024,1024,()=>{})
foliage.anisotropy=2
let forestImg=new Image()
forestImg.onload=()=>{
 const ctx=foliage.image.getContext('2d')
 ctx.drawImage(forestImg,0,0,1024,1024)
 foliage.loaded=foliage.needsUpdate=true
}
forestImg.src='/trees.webp'
const leafMat=new T.MeshBasicMaterial({map:foliage,alphaTest:.38,side:T.DoubleSide,toneMapped:false})
leafMat.userData.tree=true
const trees=Array.from({length:4},(_,i)=>{
 const geo=new T.PlaneGeometry(1,1),uv=geo.attributes.uv
 for(let j=0;j<4;j++)uv.setXY(j,(i%2)*.5+.004+uv.getX(j)*.492,(i<2?.505:.006)+uv.getY(j)*.49)
 return geo
})
function tree(d,x,h,kind){
 let size=h*(.82+.24*rand()),yaw=(rand()-.5)*1.1,offset=kind===1?.121:kind===0?-.022:0
 let tint=.77+rand()*.21
 for(let j=0;j<2;j++){
 let rot=yaw+j*PI/2
 let p=pos(d,x,h*.474)
 let a=angle(d)+rot
 p.x+=cos(a)*size*offset;p.z-=sin(a)*size*offset
 let geo=trees[kind],k=geo.uuid+leafMat.uuid,ar=sets.get(k)||{geo,material:leafMat,items:[]}
 obj.position.copy(p);obj.rotation.set(0,a,0);obj.scale.set(size,h,1);obj.updateMatrix()
 ar.items.push([obj.matrix.clone(),new T.Color(tint,tint,tint*.97)])
 sets.set(k,ar)
 }
}

let boards=[150,100,50].map(n=>banner(String(n),'#f4f0df','#191d24'))
for(let turn of [298,605,1143,1680,2265,2900,3360])for(let j=0;j<3;j++){
 let z=turn-150+j*50,s=sin(angle(turn-20)-angle(turn+20))>0?-1:1
 block(0x23262c,z,s*11.63,1,.085,2,.08);block(boards[j],z,s*11.63,2.15,2.2,1.05,.1)}
for(let s of [-1,1]){
 for(let i=0;i<3600;i+=6){
 block(0xc5c8cc,i,13*s,.55,.3,1.1,6.15)
 block(0x404854,i,13*s,1.93,.075,2.6,.075)
 block(0x465160,i,13*s,3,.06,.06,6.1)
 if(i%12===0)block(i%48?logo:side,i,12.8*s,.61,.09,.95,11.96)
 if(i%72===0){
 block(0x83888b,i,s*15,8,.22,16,.22)
 block(black,i,s*15,16,.6,1.6,4)
 for(let j=-2;j<=2;j++)block(white,i+j*.72,s*14.68,16,.07,1.3,.56)}
 if(i>243&&i<3480){
 if(rand()<.85)tree(i+rand()*3,s*(18+rand()*6),8+rand()*10,~~(rand()*4))
 if(!low||i%12===0)tree(i+3,s*(27+rand()*14),14+rand()*11,rand()>.5?0:3)
 if(!low&&i%12===0)tree(i-1,s*(37+rand()*15),16+rand()*13,~~(rand()*4))
 }else if(i%12===0)tree(i,s*(s===1?35:39),16+rand()*12,rand()>.5?3:0)

 }
 for(let i=-96;i<225;i+=24){
 if(s===1){
 for(let j=-11;j<12;j+=2){
 block(0x869094,i+j,17.91,6.63,.09,5.8,.07)
 block(0xffebba,i+j,17.89,9.14,.21,.073,1.8)}
 block(0xd8d8dc,i,23,5,9,10,24)
 for(let k of [5,8]){block(glass,i,18.3,k,.7,2.3,23.9);block(0xe7e6e4,i,18,k+1.3,3,.35,24)}
 for(let j=-9;j<=9;j+=6){block(black,i+j,18.38,1.7,.4,3.4,5.3);block(side,i+j,18.14,3.2,.1,.64,5.1)}
 }else{
 for(let j=-10;j<=10;j+=4){
 block(0x3b4659,i+j,-23,12.65,21,.2,.15,.13)
 block(white,i+j,-14,13.4,.4,.1,2.1)}
 block(0x36414f,i,-24,5,18,1,24,-.48)
 block(crowd,i,-24,5.65,18,.18,24,-.48)
 block(0xdfe4e9,i,-23,13,21,.38,24,.13)
 for(let j of [-10,2]){block(0x485469,i+j,-30,7,.35,14,.4);block(0x495260,i+j,-23,12.59,21,.38,.25,.13)}
 }}
}
for(let i=-80;i<=160;i+=10){let s=i%20?1:-1;block(0xfafafa,i,s*3,.012,3,.02,.13);for(let a of [-1,1])block(0xfafafa,i-.6,s*3+a*1.45,.012,.1,.02,1.2)}
for(let i of [32,580,1250,1930,2640,3200]){
for(let s of [-1,1])block(0x293344,i,s*11,4,.61,8,.8)
block(logo,i,0,8,23,2.8,1)
}
for(let j=-2;j<=2;j++){block(black,32,j*1.04,5.92,.95,1.56,.48);for(let k of [5.58,6.25])block(lights,31.74,j*1.04,k,.4,.4,.04)}
for(let j=-16;j<16;j++)for(let i=0;i<2;i++)block((i+j)%2?0xffffff:0x171719,i*.5, j*.5+.25,.022,.5,.02,.5)
for(let {geo,material,items} of sets.values()){
 let inst=new T.InstancedMesh(geo,material,items.length)
 items.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);if(c)inst.setColorAt(i,c)});inst.castShadow=material===leafMat||geo===cube&&material!==lights;inst.receiveShadow=true;scene.add(inst)}
let sway=0,pitch=0,lastV=0,lastT=0,oldD=0,lateral=0
let cars={},templates={},tmp=new T.Vector3(),w=0,h=0
function render(d,x,v,steer,id,others,spin=null){
 if(w!==innerWidth||h!==innerHeight||renderer.showcase!==(spin!=null)){renderer.showcase=spin!=null;w=innerWidth;h=innerHeight;renderer.setPixelRatio(min(devicePixelRatio,low?1:2,Math.sqrt((low?1100000:4200000)/w/h)));renderer.setSize(w,h,false);cam.aspect=w/h}
 for(let o of Object.values(cars))o.visible=false
 function show(key,id,z,u){
 let k=key+':'+id,a=cars[k]
 if(!a){
 let template=templates[id]??=vehicle(id)
 if(key===0)a=template
 else{
 a=new T.Group()
 for(let child of template.children)a.add(child.clone())
 a.userData.wheels=a.children.slice(-4)
 a.scale.copy(template.scale)
 a.userData.body=a.children[0]
 a.userData.body.children.forEach(o=>{if(o.material===template.userData.stop)o.material=lamp})
 }
 scene.add(a);cars[k]=a}
 a.visible=true;place(a,z,u*7.75);a.userData.wheels.forEach(o=>{o.children[0].rotation.x=-z/.366;o.rotation.y=0})
 if(key!==0){
 const delta=z-a.userData.prevD,dx=u-a.userData.prevX
 const turn=delta>.02&&delta<15?T.MathUtils.clamp(dx*7.75/delta,-.18,.18):0
 const smooth=T.MathUtils.damp(a.userData.turn||0,turn,9,min(.1,(performance.now()-lastT)/1000))
 a.userData.prevD=z;a.userData.prevX=u;a.userData.turn=smooth
 a.rotateY(-smooth*.47)
 a.userData.body.rotation.set(0,0,window.vrMotion?smooth*.09:0)
 a.userData.body.position.y=0
 for(let o of a.userData.wheels){
 if(o.position.z<0)o.rotation.y=-smooth
 // Hide sub-pixel wheel details at racing distance, leaving tire silhouettes.
 for(let m of o.children[0].children)m.visible=z-d<38||m.material===mats[0x16181b]||m.material===black
 }
 }
 return a}
  lights.color.set(window.gridReady?0x25090b:0xff1623);let mine=show(0,id,d,x)
 for(let p of others)show(p.i+1,p.car||0,p.d,p.x)
 const now=performance.now(),dt=min(.12,max(0,(now-lastT)/1000)),rate=1-Math.exp(-dt*8),speed=v/85
 const reset=spin!==null||d===0||d<oldD||now-lastT>500
 if(reset){sway=pitch=0;lastV=v;lateral=x}
 const motion=window.vrMotion!==false,view=window.viewMode||0
 const curve=sin(angle(d-4)-angle(d+4))*10
 sway+=(steer*min(v/14,1)-sway)*rate
 pitch+=((v-lastV)/max(.008,dt)/55-pitch)*rate
 pitch=max(-1,min(.7,pitch));lateral+=(x-lateral)*rate
 lastV=v;lastT=now;oldD=d
 const brake=!!window.vrBrake&&spin===null,rumble=motion?speed*(abs(x)>.92?.048:.007)*sin(d*1.27):0
 mine.userData.stop.color.set(brake?0xff4632:0xd50818)
 mine.rotateY(-sway*(.091-.041*speed))
 mine.userData.body.rotation.z=(sway*.018+T.MathUtils.clamp(curve*speed*speed*.012,-.016,.016))*(motion?1:0)
 mine.userData.body.rotation.x=motion?pitch*.028:0
 mine.userData.body.position.y=rumble*.35
 for(let wheel of mine.userData.wheels)if(wheel.position.z<0)wheel.rotation.order='YXZ',wheel.rotation.y=-(sway*(.30-.198*speed)+T.MathUtils.clamp(curve*.033,-.09,.09)*min(1,speed*4))
 sun.target.position.copy(pos(d+9,0));sun.position.copy(sun.target.position).add(vec(24,32,-69))
 brakeLight.position.copy(pos(d-2.55,x*7.75,.56));brakeLight.intensity=brake?5.5:.28
 if(spin!==null){
 cam.fov=39;let r=max(8.4,9/cam.aspect)
 cam.position.copy(mine.position).add(vec(sin(spin)*r,1.87+.24*sin(spin*2),cos(spin)*r));cam.lookAt(mine.position.clone().add(vec(0,.81,0)))
 }else{
 let hood=view===2,lowCam=view===1
 const reach=hood?-1.09:lowCam?6.46:7.85
 const height=hood?1.105:lowCam?1.65:2.82
 cam.fov=(hood?69:lowCam?60:54)+(motion?speed*12:5)+max(0,1-cam.aspect)*30
 cam.position.copy(pos(d-reach-(motion&&!hood?pitch*.36:0),hood?x*7.75:(x*.67+lateral*.33)*7.55,height+rumble+(motion&&!hood?pitch*.11:0)))
 cam.lookAt(pos(d+(hood?18:12),x*(hood?7.75:6.48),hood?.23:lowCam?.69:.29))
 if(motion)cam.rotateZ(-sway*.023-curve*.014*speed+rumble*.04)}
 cam.userData.distance=d;cam.updateProjectionMatrix();renderer.render(scene,cam)
 function project(p){let a=p.clone().project(cam);return [a.x,a.y,a.z]}
 let lamps=[-.65,.65].map(u=>project(mine.localToWorld(vec(u,window.fleet[id][7]-.235,2.23))))
 window.vrFx={lamps,sun:project(cam.position.clone().add(vec(124,52,-390))),sway,brake,speed,gpu}
 for(let p of others){tmp.copy(pos(p.d,p.x*7.75,1.94)).project(cam);p.u=tmp.x;p.y=tmp.y}
}
return {render,gpu,bend:d=>sin(angle(d-4)-angle(d+4))*10,point}}
try{window.vr=init()}catch(e){console.warn('3D unavailable',e)}
function software(canvas){
const ctx=canvas.getContext('2d',{alpha:false}),mat4=new T.Matrix4(),view=new T.Matrix4(),matrix=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(),vp=new T.Matrix4(),point=vec(),normal=vec(),sun=vec(-.61,.69,-.43),col=new T.Color()
let W,H,image,pixels,depth
const maps=new Map()
function getPixels(t){
 if(!t)return null
 if(t.loaded){maps.delete(t);t.loaded=false}if(!maps.has(t)){let c=t.image;maps.set(t,{w:c.width,h:c.height,p:new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)})}
 return maps.get(t)}
function tri(a,b,c,base,light,texture){
 let ax=a[0],ay=a[1],bx=b[0],by=b[1],cx=c[0],cy=c[1]
 let det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
 if(abs(det)<.08)return
 let l=max(0,Math.ceil(min(ax,bx,cx))),r=min(W-1,Math.floor(max(ax,bx,cx))),top=max(0,Math.ceil(min(ay,by,cy))),bot=min(H-1,Math.floor(max(ay,by,cy)))
 if(l>r||top>bot)return
 let dx=(by-cy)/det,dy=(cx-bx)/det,ex=(cy-ay)/det,ey=(ax-cx)/det
 for(let y=top;y<=bot;y++){
 let u=(l-cx)*dx+(y-cy)*dy,v=(l-cx)*ex+(y-cy)*ey,j=y*W+l
 for(let x=l;x<=r;x++,j++,u+=dx,v+=ex){
 let k=1-u-v
 if(u<-.00001||v<-.00001||k<-.00001)continue
 let p=u*a[2],q=v*b[2],s=k*c[2],z=p+q+s
 if(z<=depth[j])continue
 let color=base
 if(texture){
 let tx=Math.floor((p*a[3]+q*b[3]+s*c[3])/z*texture.w)&(texture.w-1)
 let ty=Math.floor((1-(p*a[4]+q*b[4]+s*c[4])/z)*texture.h)%texture.h
 if(ty<0)ty+=texture.h
 color=texture.p[ty*texture.w+tx]
 if((color>>>24)<95)continue}
 let f=min(.94,max(0,(1/z-48)*.0036)),t=(1-f)*(light<0?u*a[6]+v*b[6]+k*c[6]:light)
 if(texture&&texture.w===128&&texture.h===128){let alpha=(color>>>24)/255;t=1-alpha;color=pixels[j]}
 pixels[j]=0xff000000|(min(255,(color&255)*t+212*f))|((min(255,((color>>8)&255)*t+174*f))<<8)|((min(255,((color>>16)&255)*t+155*f))<<16)
 depth[j]=z
 }}}
function draw(o,m){
 let geo=o.geometry,attr=geo.attributes,idx=geo.index?.array||Array.from({length:attr.position.count},(_,i)=>i),material=o.material,map=getPixels(material.map)
 if(!geo.boundingSphere)geo.computeBoundingSphere()
 sphere.copy(geo.boundingSphere).applyMatrix4(m)
 if(!frustum.intersectsSphere(sphere))return
 matrix.multiplyMatrices(view,m)
 let coords=geo.userData.coords??=Array.from({length:attr.position.count},()=>new Float64Array(7))
 let reflective=material.metalness>.16,nmat=new T.Matrix3().getNormalMatrix(m)
 let f=camRef.projectionMatrix.elements[5]*H*.5
 const strip=geo.userData.track,first=Math.floor(camRef.userData.distance/2)-155
 for(let n=0;n<(strip?626:coords.length);n++){
 let i=strip?(n>=624?3600+n-624:(first*2+n+3600)%3600):n
 let row=coords[i];point.fromBufferAttribute(attr.position,i).applyMatrix4(matrix)
 let z=-point.z;row[5]=z
 if(reflective){
 normal.fromBufferAttribute(attr.normal,i).applyMatrix3(nmat).normalize()
 let y=normal.y,s=normal.dot(sun)
 let t=normal.x*camRef.matrixWorld.elements[8]+normal.z*camRef.matrixWorld.elements[10]
 row[6]=.31+.28*y+.48*max(0,s)+.27*Math.pow(max(0,y),9)+.62*Math.exp(-((y-.28-t*.19)**2)*110)+.16*(1-abs(t))
 }
 row[0]=W*.5+point.x*f/max(.08,z);row[1]=H*.5-point.y*f/max(.08,z);row[2]=1/max(z,.08)
 if(map){row[3]=attr.uv.getX(i)*material.map.repeat.x;row[4]=attr.uv.getY(i)*material.map.repeat.y}}
 col.copy(material.color).convertLinearToSRGB()
 let base=0xff000000|Math.round(col.r*255)|(Math.round(col.g*255)<<8)|(Math.round(col.b*255)<<16)
 for(let n=0;n<(strip?311*6:idx.length);n+=3){
 let i=strip?(first*6+n+10800)%10800:n
 let a=coords[idx[i]],b=coords[idx[i+1]],c=coords[idx[i+2]]
 if(min(a[0],b[0],c[0])>W||max(a[0],b[0],c[0])<0||min(a[1],b[1],c[1])>H||max(a[1],b[1],c[1])<0)continue; if(max(a[5],b[5],c[5])<.08||min(a[5],b[5],c[5])>275)continue
 if(min(a[5],b[5],c[5])<.08&&geo.attributes.position.count<1200)continue
 if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0])&&material.side!==T.DoubleSide)continue
 normal.fromBufferAttribute(attr.normal,idx[i]).applyMatrix3(nmat).normalize()
 let light=material.userData.tree?.92:material.isMeshBasicMaterial?1:.55+.23*normal.y+.43*max(0,normal.dot(sun))
 if(reflective)light=-1
 tri(a,b,c,base,light,map)
 }}
let camRef
return {setPixelRatio(){},setSize(w,h){let ratio=this.showcase&&!window.vrLow?min(1.4,1920/w,1200/h):min(1,(window.vrLow?680:1040)/w,(window.vrLow?440:720)/h);W=canvas.width=Math.round(w*ratio);H=canvas.height=Math.round(h*ratio);image=ctx.createImageData(W,H);pixels=new Uint32Array(image.data.buffer);depth=new Float32Array(W*H)},render(scene,cam){
camRef=cam;scene.updateMatrixWorld();cam.updateMatrixWorld();view.copy(cam.matrixWorldInverse);vp.multiplyMatrices(cam.projectionMatrix,view);frustum.setFromProjectionMatrix(vp)
depth.fill(0);let sky=getPixels(scene.background),angle=Math.atan2(cam.matrixWorld.elements[8],cam.matrixWorld.elements[10]),f=cam.projectionMatrix.elements[5]*H*.5
let columns=new Uint16Array(W)
for(let x=0;x<W;x++)columns[x]=Math.floor(512-angle*326+Math.atan((x-W*.5)/f)*326)&2047
for(let y=0;y<H;y++){let row=Math.floor(512+1024*(Math.atan((y-H*.5)/f)+Math.asin(cam.matrixWorld.elements[9]))/PI)
if(row>524){pixels.fill(0xff334430,y*W);break}for(let x=0;x<W;x++)pixels[y*W+x]=sky.p[row*2048+columns[x]]}
scene.traverseVisible(o=>{if(!o.isMesh||o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width>100)return
if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,mat4);let e=mat4.elements;if((e[12]-cam.position.x)**2+(e[14]-cam.position.z)**2<210**2)draw(o,mat4)}}else draw(o,o.matrixWorld)})
ctx.putImageData(image,0,0)
}}}
