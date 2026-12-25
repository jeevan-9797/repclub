import { get,put,del,head,issueSignedToken,presignUrl,BlobPreconditionFailedError } from '@vercel/blob'
import {createHash,randomUUID} from 'node:crypto'
const hash=s=>createHash('sha256').update(s).digest('hex')
const file='club/state.json',access='private'
const types=['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm','video/quicktime']
function check(ok,message='Invalid request',status=400){if(!ok)throw Object.assign(Error(message),{userStatus:status})}
const validName=n=>typeof n==='string'&&n.trim()&&n.length<=55
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Date.parse(d)<=Date.now()+86400000&&new Date(d).toISOString().startsWith(d)
const validToday=d=>validDate(d)&&Math.abs(Date.parse(d)-Date.now())<38*3600000
async function sign(pathname,operation,mime){
 const options={pathname,validUntil:Date.now()+15*60000,...(mime?{allowedContentTypes:[mime],maximumSizeInBytes:100000000}:{})}
 const auth=await issueSignedToken({...options,operations:[operation]})
 const {presignedUrl}=await presignUrl(auth,{...options,operation,access,...(mime?{allowOverwrite:false,addRandomSuffix:false}:{})})
 return presignedUrl
}
export function view(data,uid){
 const users=data.users.map(({id,name})=>({id,name,days:[...new Set(data.entries.filter(e=>e.user===id&&['workout','checkin'].includes(e.kind)).map(e=>e.date))]}))
 return {uid:users.some(u=>u.id===uid)?uid:null,slot:uid,users,entries:data.entries.filter(e=>e.user===uid||e.kind==='post').map(({media,...e})=>e)}
}
export async function change(data,uid,route,b){
 const entries=data.entries
 function add(kind,fields){entries.unshift({kind,user:uid,id:++data.seq,created:Date.now(),...fields})}
 if(route==='login'){
 check(!data.users.some(u=>u.id===uid)&&b.id===uid&&validName(b.name)&&b.name.length<=22,'Choose a valid name for your spot.')
 data.users.push({id:uid,name:b.name.trim()})
 return
 }
 check(data.users.some(u=>u.id===uid),'Create your profile first.',403)
 if(route==='delete'){
 const i=entries.findIndex(e=>e.id===b.id&&e.user===uid)
 check(i>=0,'Entry unavailable',404)
 return entries.splice(i,1)[0].media
 }
 if(route==='plan'){
 check(Array.isArray(b.plan)&&b.plan.length===7&&b.plan.every(d=>typeof d.title==='string'&&d.title.length<=35&&Array.isArray(d.names)&&d.names.length<=40&&d.names.every(validName)))
 const i=entries.findIndex(e=>e.kind==='plan'&&e.user===uid)
 if(i>=0)entries.splice(i,1)
 add('plan',{plan:b.plan})
 }else if(route==='checkin'){
 check(validToday(b.date))
 if(!entries.some(e=>e.kind==='checkin'&&e.date===b.date&&e.user===uid))add('checkin',{date:b.date})
 }else if(route==='workout'){
 check(validDate(b.date)&&Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100&&b.items.every(i=>validName(i.name)&&['kg','min'].includes(i.unit)&&[i.sets,i.reps,i.weight].every(n=>Number.isFinite(n)&&n>=0&&n<=10000)&&Number.isInteger(i.sets)&&i.sets>0&&Number.isInteger(i.reps)&&i.reps>0&&(i.unit==='kg'||i.weight>0)))
 add('workout',{date:b.date,items:b.items})
 }else if(route==='post'){
 const caption=String(b.caption||'').trim(),challenge=b.challenge===true,media=b.media||null
 check(caption.length<=600&&(caption||media),'Add a caption, photo or video.')
 check(!challenge||(validToday(b.day)&&Number(b.day.slice(-2))<=7),'Challenge week has ended.')
 let mime=null
 if(media){
 check(typeof media==='string'&&media.startsWith('media/'+uid+'/')&&/^media\/[1-4]\/[a-f0-9-]{36}$/.test(media)&&!entries.some(e=>e.media===media))
 const obj=await head(media)
 check(obj.pathname===media&&types.includes(obj.contentType)&&obj.size<=100000000,'Upload unavailable.')
 mime=obj.contentType
 }
 add('post',{caption,challenge,media,mime,day:b.day})
 }else check(false)
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{
 const u=new URL(req.url,'https://app.local')
 const route=u.pathname.startsWith('/api/')?u.pathname.slice(5):u.searchParams.get('route')||req.query.route
 const write=req.method==='POST'
 check(!write||req.headers['x-club']==='1','Invalid request',403)
 if(write&&route==='logout'){
 res.setHeader('Set-Cookie','__Host-club=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0')
 return res.json({ok:true})
 }
 const credential=write&&route==='access'?req.body?.key:req.cookies['__Host-club']
 if(!credential&&route==='state')return res.json({locked:true})
 check(typeof credential==='string'&&/^[a-f0-9]{64}$/.test(credential),'Use your private sign-in link.',401)
 for(let n=0;n<4;n++){
 const read=await get(file,{access,useCache:false})
 check(read?.stream,'Setup in progress',503)
 const data=await new Response(read.stream).json()
 const uid=data.keys.indexOf(hash(credential))+1
 if(!uid&&route==='state')return res.json({locked:true})
 check(uid,'Invalid sign-in link.',401)
 if(route==='verify-icon'&&write&&uid===1){
 const path='media/1/2d56de68-bb2f-4a7f-9705-1fa08a03d809'
 const info=await head(path)
 const r=await fetch(await sign(path,'get'))
 check(r.ok&&info.pathname===path&&info.contentType==='image/png'&&(await r.arrayBuffer()).byteLength===2997,'Media test failed')
 await del(path)
 return res.json({verified:true})
 }
 if(route==='access'&&write){
 res.setHeader('Set-Cookie','__Host-club='+credential+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000')
 return res.json({ok:true})
 }
 if(route==='state')return res.json(view(data,uid))
 if(route.startsWith('media/')){
 const row=data.entries.find(e=>e.kind==='post'&&e.id===Number(route.split('/')[1]))
 check(row?.media,'Missing media',404)
 return res.redirect(307,await sign(row.media,'get'))
 }
 check(write&&JSON.stringify(req.body||{}).length<60000)
 if(route==='upload'){
 check(types.includes(req.body.mime)&&data.users.some(u=>u.id===uid),'Unsupported file type.')
 const media='media/'+uid+'/'+randomUUID()
 return res.json({media,url:await sign(media,'put',req.body.mime)})
 }
 const remove=await change(data,uid,route,req.body)
 try{
 await put(file,JSON.stringify(data),{access,contentType:'application/json',allowOverwrite:true,ifMatch:read.blob.etag,addRandomSuffix:false})
 }catch(err){if(err instanceof BlobPreconditionFailedError)continue;throw err}
 if(remove)await del(remove)
 return res.json({ok:true})
 }
 check(false,'Another member saved at the same time. Try again.',409)
 }catch(e){
 if(!e.userStatus)console.error(e.name,e.message?.split('https')[0].slice(0,120))
 res.status(e.userStatus||500).json({error:e.userStatus?e.message:'Could not save. Try again.'})
 }
}
