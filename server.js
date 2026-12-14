const origin="https://volt-ridge.anmol-infinex.workers.dev"
export default {async fetch(req,{DB}){
let url=new URL(req.url),path=url.pathname
if(path!='/sync'){
let a=assets[path]
if(path==='/robots.txt')return new Response('User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml')
if(path==='/sitemap.xml')return new Response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url></urlset>',{headers:{'Content-Type':'application/xml'}})
if(!a)return new Response('Missing',{status:404})
return new Response(Uint8Array.fromBase64 ? Uint8Array.fromBase64(a[1]) : Uint8Array.from(atob(a[1]),c=>c.charCodeAt(0)),{headers:{'Content-Type':a[0],...(a[2]?{'Content-Encoding':'gzip'}:{}),'Cache-Control':path==='/'?'no-cache':'public,max-age=3600'},...(a[2]?{encodeBody:"manual"}:{})})
}
const fail=error=>Response.json({error},{status:400})
if(req.method!='POST'||!req.headers.get('content-type')?.includes('application/json'))return fail('Invalid request')
let body=await req.text()
if(body.length>1024)return fail('Invalid request')
let input
try{input=JSON.parse(body)}catch{return fail('Invalid request')}
if(!input||!['create','join','leave','start','poll','tick'].includes(input.action))return fail('Invalid action')
let {action,code,key,name,car,d,x,v}=input,now=Date.now(),sql=(q,...args)=>DB.prepare(q).bind(...args).first()
if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key))return fail('Invalid driver')
if(['create','join'].includes(action)&&!(typeof name==='string'&&/^[a-z0-9 _-]{1,14}$/i.test(name)&&name.trim()))return fail('Enter a driver name')
let player={car:Number.isInteger(car)&&car>=0&&car<10?car:0,name:String(name||'Driver').trim(),d:0,x:0,v:0,t:now}
function send(data){
if(!data)return fail('Room closed or driver disconnected')
let r=JSON.parse(data.data),p=Object.entries(r.p)
return Response.json({code,start:r.start,now:Date.now(),me:p.findIndex(([k])=>k===key),players:p.map(([,v])=>v)})
}
if(action==='create'){
code=crypto.randomUUID().slice(0,6).toUpperCase()
await DB.prepare('DELETE FROM rooms WHERE updated<?').bind(now-1800000).run()
return send(await sql('INSERT INTO rooms VALUES(?,?,0,?) RETURNING data',code,JSON.stringify({start:0,p:{[key]:player}}),now))
}
if(typeof code!=='string'||!/^[A-F0-9]{6}$/.test(code))return fail('Enter a six-character room code')
let j='$.p."'+key+'"'
if(action==='tick'){
 if(![d,v,x].every(Number.isFinite)||d<0||d>3600||v<0||v>85||Math.abs(x)>1.33)return fail('Invalid race update')
 const q=`UPDATE rooms SET updated=?1,data=json_set(data,?2||'.t',?1,?2||'.d',?3,?2||'.v',?4,?2||'.x',?5,?2||'.finish',coalesce(json_extract(data,?2||'.finish'),?6)) WHERE code=?7 AND json_extract(data,?2) IS NOT NULL AND json_extract(data,?2||'.left') IS NULL AND json_extract(data,'$.start')>0 AND ?3>=json_extract(data,?2||'.d') AND ?3<=max(0,(?1-json_extract(data,'$.start'))*0.085+1) RETURNING data`
 return send(await sql(q,now,j,d,v,x,d===3600?now:null,code))
}
if(action==='leave'){
 let left=await sql(`UPDATE rooms SET data=json_set(data,?||'.left',1) WHERE code=? AND json_extract(data,'$.start')>0 AND json_extract(data,?) IS NOT NULL RETURNING data`,j,code,j)
 if(left)return send(left)
}
for(let i=0;i<15;i++){
let row=await sql('SELECT * FROM rooms WHERE code=? AND updated>?',code,now-1800000)
if(!row)return fail('Room not found. Check the code.')
let r=JSON.parse(row.data)
if(r.start){
 if(action==='join')return fail('This race has started')
 if(!r.p[key])return fail('Session expired')
 return send(row)
}
if(action==='poll'&&r.p[key]&&now-r.p[key].t<8000&&Object.values(r.p).every(p=>now-p.t<30000))return send(row)
if(!r.start)for(let k in r.p)if(now-r.p[k].t>30000)delete r.p[k]
if(action==='join'){
if(r.p[key])return send(row)
if(!Object.keys(r.p).length)return fail('Room closed')
if(Object.keys(r.p).length>=10)return fail('Room full · 10 drivers')
r.p[key]=player
}else{
if(!r.p[key])return fail('Session expired')
if(action==='leave'){delete r.p[key]}
else{
r.p[key].t=now
if(action==='start'&&Object.keys(r.p)[0]===key&&!r.start)r.start=now+4500

}}
let out=await sql('UPDATE rooms SET data=?,updated=?,rev=rev+1 WHERE code=? AND rev=? RETURNING data',JSON.stringify(r),now,code,row.rev)
if(out)return send(out)
}
return fail('Room busy. Try again.')
}}
