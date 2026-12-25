const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
const json=(obj,status=200)=>Response.json(obj,{headers,status})
function check(ok,error='Check your input.',status=400){if(!ok)throw json({error},status)}
const validName=n=>typeof n==='string'&&n.trim()&&n.length<=55
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Date.parse(d)<=Date.now()+86400000&&new Date(d).toISOString().startsWith(d)
export default {async fetch(req,env){
 try{
 const url=new URL(req.url),p=url.pathname,db=env.DB,files=env.BUCKET
 if(!p.startsWith('/api/')){
 const file=assets[p==='/'?'/index.html':p]
 if(!Array.isArray(file))return new Response('Not found',{status:404})
 return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{...headers,'content-type':file[0]+(file[0].startsWith('text/')?';charset=utf-8':'' )}})
 }
 const identity=req.headers.get('oai-authenticated-user-id')
 check(identity,'Please sign in again.',401)
 const sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q)
 const uid=(await sql('SELECT id FROM users WHERE identity=?',identity).first())?.id
 if(p==='/api/state'){
 const {results:users}=await sql('SELECT id,name FROM users').all()
 if(!uid)return json({users:users.map(u=>({id:u.id})),entries:[]})
 const [dates,entries]=await db.batch([
 sql("SELECT DISTINCT user,json_extract(body,'$.date') day FROM entries WHERE kind IN ('workout','checkin')"),
 sql("SELECT id,user,kind,body,mime,created FROM entries WHERE user=? OR kind='post' ORDER BY created DESC",uid)])
 for(const u of users)u.days=dates.results.filter(d=>d.user===u.id).map(d=>d.day)
 return json({uid,users,entries:entries.results.map(({body,...e})=>({...e,...JSON.parse(body)}))})
 }
 if(p.startsWith('/api/media/')){
 check(uid,'Create a profile first.',403)
 const row=await sql("SELECT media,mime FROM entries WHERE kind='post' AND id=?",p.split('/').pop()).first()
 check(row?.media,'Missing media',404)
 const file=await files.get(row.media,{range:req.headers})
 check(file,'Missing media',404)
 let h={...headers,'content-type':row.mime,'accept-ranges':'bytes','content-length':String(file.size)}
 const range=file.range
 if(range&&req.headers.has('range')){
 const start=range.offset??Math.max(0,file.size-range.suffix),len=range.length??file.size-start
 h['content-range']='bytes '+start+'-'+(start+len-1)+'/'+file.size
 h['content-length']=String(len)
 }
 return new Response(req.method==='HEAD'?null:file.body,{headers:h,status:h['content-range']?206:200})
 }
 check(req.method==='POST'&&req.headers.get('x-club')==='1'&&(!req.headers.has('origin')||req.headers.get('origin')===url.origin),'Invalid request',403)
 const size=Number(req.headers.get('content-length')||0)
 check(size<=(p==='/api/post'?100000000:60000),'Upload too large')
 check(uid||p==='/api/login','Please create a profile.',403)
 const b=p==='/api/post'?{}:await req.json()
 const insert=(kind,body,media=null,mime=null)=>sql('INSERT INTO entries(user,kind,body,media,mime,created) VALUES(?,?,?,?,?,?)',uid,kind,JSON.stringify(body),media,mime,Date.now()).run()
 if(p==='/api/login'){
 check(!uid&&Number.isInteger(b.id)&&b.id>=1&&b.id<=4&&validName(b.name)&&b.name.length<=22,'Choose a name and an available spot.')
 const r=await sql('INSERT OR IGNORE INTO users VALUES(?,?,?)',b.id,identity,b.name.trim()).run()
 check(r.meta.changes===1,'Spot already taken. Reload to choose another.',409)
 }else if(p==='/api/delete'){
 const row=await sql('DELETE FROM entries WHERE id=? AND user=? RETURNING media',b.id,uid).first()
 if(row?.media)await files.delete(row.media)
 }else if(p==='/api/plan'){
 check(Array.isArray(b.plan)&&b.plan.length===7&&b.plan.every(d=>typeof d.title==='string'&&d.title.length<=35&&Array.isArray(d.names)&&d.names.length<=40&&d.names.every(validName)))
 await sql("INSERT OR REPLACE INTO entries(user,kind,body,created) VALUES(?,'plan',?,?)",uid,JSON.stringify({plan:b.plan}),Date.now()).run()
 }else if(p==='/api/checkin'){
 check(validDate(b.date)&&Math.abs(Date.parse(b.date)-Date.now())<38*3600000)
 await insert('checkin',{date:b.date})
 }else if(p==='/api/workout'){
 check(validDate(b.date)&&Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100&&b.items.every(i=>validName(i.name)&&['kg','min'].includes(i.unit)&&[i.sets,i.reps,i.weight].every(n=>Number.isFinite(n)&&n>=0&&n<=10000)&&Number.isInteger(i.sets)&&i.sets>0&&Number.isInteger(i.reps)&&i.reps>0&&(i.unit==='kg'||i.weight>0)))
 await insert('workout',{date:b.date,items:b.items})
 }else if(p==='/api/post'){
 const caption=decodeURIComponent(req.headers.get('x-caption')||'').trim(),challenge=req.headers.get('x-challenge')==='1'
 const day=req.headers.get('x-day')
 check(!challenge||(validDate(day)&&Math.abs(Date.parse(day)-Date.now())<38*3600000&&Number(day.slice(-2))<=7),'Challenge week has ended.')
 check(caption.length<=600&&(caption||size),'Add a caption, photo or video.')
 let media=null,mime=null
 if(size){
 mime=req.headers.get('content-type')
 check(/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/.test(mime),'Choose a JPEG, PNG, GIF, WebP, MP4, WebM or MOV file.')
 media=crypto.randomUUID()
 await files.put(media,req.body)
 }
 try{await insert('post',{caption,challenge,day},media,mime)}catch(e){if(media)await files.delete(media);throw e}
 }else return json({error:'Not found'},404)
 return json({ok:true})
 }catch(e){if(e instanceof Response)return e;console.error(e.message);return json({error:'Could not complete the request. Please try again.'},500)}
}}
