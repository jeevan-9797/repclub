import { get,put,del,head,issueSignedToken,presignUrl,BlobPreconditionFailedError } from '@vercel/blob'
import {createHash,randomUUID} from 'node:crypto'
import {waitUntil} from '@vercel/functions'
import {setSubscription,publicKey,notify,deliver,targets} from '../lib/push.js'
import {publish,stream,readState} from '../lib/live.js'
const hash=s=>createHash('sha256').update(s).digest('hex')
const file='club/state.json',access='private'
function writeState(data,tag){
 // A weak validator for a compressed response is not a storage version.
 check(tag&&!tag.startsWith('W/'),'Storage version unavailable. Please retry.',503)
 return put(file,JSON.stringify(data),{access,contentType:'application/json',allowOverwrite:true,ifMatch:tag,addRandomSuffix:false})
}
const types=['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm','video/quicktime']
function check(ok,message='Invalid request',status=400){if(!ok)throw Object.assign(Error(message),{userStatus:status})}
const validName=n=>typeof n==='string'&&n.trim()&&n.length<=55
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Date.parse(d)<=Date.now()+86400000&&new Date(d).toISOString().startsWith(d)
const validToday=d=>validDate(d)&&Math.abs(Date.parse(d)-Date.now())<38*3600000
function challengeDay(offset){
 check(Number.isInteger(offset)&&offset>=-840&&offset<=720,'Check your device time zone.')
 return new Date(Date.now()-offset*60000).toISOString().slice(0,10)
}
function canChangeChallenge(entries,item,uid){
 check(item?.kind==='challenge'&&item.user===uid,'Only the creator can change this challenge.',403)
 check(!entries.some(e=>e.kind==='post'&&e.challengeId===item.id),'This challenge already has check-ins.',409)
}
async function sign(pathname,operation,mime){
 const options={pathname,validUntil:Date.now()+15*60000,...(mime?{allowedContentTypes:[mime],maximumSizeInBytes:100000000}:{})}
 const auth=await issueSignedToken({...options,operations:[operation]})
 const {presignedUrl}=await presignUrl(auth,{...options,operation,access,...(mime?{allowOverwrite:false,addRandomSuffix:false}:{})})
 return presignedUrl
}
function conversation(data,uid,to){
 check(data.users.some(u=>u.id===uid)&&Number.isInteger(to)&&(to===0||to!==uid&&data.users.some(u=>u.id===to)),'Unknown conversation',403)
 return to===0?'crew':[uid,to].sort().join('-')
}
function latest(data,uid){
 const peers=data.users.filter(u=>u.id!==uid).map(u=>u.id)
 return Object.fromEntries([0,...peers].map(to=>{
  const last=data.chats?.[conversation(data,uid,to)]?.at(-1)
  return [to,last&&last.user!==uid?last.id:null]
 }))
}
export function revision(data,uid){
 const peers=data.users.filter(u=>u.id!==uid).map(u=>u.id)
 return hash(JSON.stringify([0,...peers].map(to=>{
  const list=data.chats?.[conversation(data,uid,to)]
  return [list?.length,list?.at(-1)?.id]
 })))
}
async function dispatch(data,uid,route,body){
 const expired=await notify(data,uid,route,body)
 if(!expired.length)return
 const read=await readState()
 const current=await new Response(read.stream).json()
 current.devices=(current.devices||[]).filter(d=>!expired.includes(d.subscription.endpoint))
 try{
  await writeState(current,read.blob.etag)
 }catch(e){if(!(e instanceof BlobPreconditionFailedError))throw e}
}
export function messages(data,uid,to,before=Infinity,limit=50){
 const room=conversation(data,uid,to)
 const list=data.chats?.[room]||[]
 const end=before===Infinity?list.length:list.findIndex(m=>m.id===before)
 check(end>=0,'Message unavailable',404)
 check(Number.isSafeInteger(limit)&&limit>=1)
 return {items:list.slice(Math.max(0,end-limit),end),earlier:end>limit,latest:latest(data,uid)}
}
function weeklyTotals(entries){
 const totals={}
 for(const w of entries){
  if(w.kind!=='workout')continue
  const monday=new Date(w.date+'T00:00:00Z')
  monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7)
  const week=monday.toISOString().slice(0,10)
  const summary=(totals[w.user]??={})[week]??={workouts:0,volume:0,sets:0,minutes:0}
  summary.workouts++
  for(const item of w.items){
   if(item.unit==='min')summary.minutes+=item.weight
   else{
    summary.sets+=item.sets
    summary.volume+=item.weight*item.sets*item.reps
   }
  }
 }
 return totals
}
function liftSummaries(entries){
 const lifts=new Map()
 // Entries are newest first. Visit the last set first for same-day ties.
 for(const w of entries){
  if(w.kind!=='workout')continue
  for(let i=w.items.length-1;i>=0;i--){
   const item=w.items[i]
   const name=item.name.trim().replace(/\s+/g,' '),key=item.unit+':'+name.toLowerCase()
   if(!lifts.has(key))lifts.set(key,{name,unit:item.unit,results:{},daily:{}})
   const {results,daily}=lifts.get(key)
   const set={weight:item.weight,reps:item.reps,date:w.date}
   // Keep actual sets paired. A high-rep set need not be the heaviest one.
   const point=(daily[w.user]??={})[w.date]??={}
   const {weight,reps}=item
   if(!point.weight||weight>point.weight[0]||weight===point.weight[0]&&reps>point.weight[1])point.weight=[weight,reps]
   if(item.unit==='kg'&&(!point.reps||reps>point.reps[1]||reps===point.reps[1]&&weight>point.reps[0]))point.reps=[weight,reps]
   const record=results[w.user]??={best:set,latest:set}
   if(set.date>record.latest.date)record.latest=set
   const best=record.best
   if(set.weight>best.weight||set.weight===best.weight&&
    (set.reps>best.reps||set.reps===best.reps&&set.date>best.date))record.best=set
  }
 }
 return [...lifts.values()].sort((a,b)=>a.name.localeCompare(b.name))
}
export function view(data,uid){
 const users=data.users.map(({id,name,avatar,photoVersion})=>({id,name,avatar,photoVersion,days:[...new Set(data.entries.filter(e=>e.user===id&&['workout','checkin'].includes(e.kind)).map(e=>e.date))]}))
 const self=data.users.find(u=>u.id===uid)
 const totals=self?weeklyTotals(data.entries):{}
 const splits={}
 for(const u of users){
  u.weeks=totals[u.id]||{}
  const saved=data.entries.find(e=>e.user===u.id&&e.kind==='plan')
  if(saved)splits[u.id]=saved.plan.map(({title,names})=>({title,names}))
 }
 return {uid:self?uid:null,slot:uid,latest:self?latest(data,uid):{},playlist:self?.playlist||'',users,splits,lifts:self?liftSummaries(data.entries):[],entries:data.entries.filter(e=>e.user===uid||['post','reply','challenge'].includes(e.kind)).map(({media,...e})=>e)}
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
 if(route==='rename'){
  check(validName(b.name)&&b.name.trim().length<=22&&!/[\r\n]/.test(b.name),'Use a name between 1 and 22 characters.')
  data.users.find(u=>u.id===uid).name=b.name.trim()
  return
 }
 if(route==='subscription'){
  setSubscription(data,uid,b)
  return
 }
 if(route==='challenge'){
  const today=challengeDay(b.offset)
  const existing=b.id==null?null:entries.find(e=>e.id===b.id)
  if(b.id!=null)canChangeChallenge(entries,existing,uid)
  check(validName(b.title)&&typeof b.goal==='string'&&b.goal.trim()&&b.goal.length<=300,'Add a name and a daily goal.')
  const start=b.start
  check(typeof start==='string'&&/^\d{4}-\d\d-\d\d$/.test(start)&&Number.isFinite(Date.parse(start))&&new Date(start).toISOString().startsWith(start)&&start>=today&&start<'9999-12-26','Choose today or a future start date.')
  const period=start.slice(0,7)
  const others=entries.filter(e=>e.kind==='challenge'&&e!==existing&&e.start.startsWith(period))
  check(others.length<2,'Your crew already has two challenges starting this month. Choose another month.',409)
  const fields={title:b.title.trim(),goal:b.goal.trim(),start,end:new Date(Date.parse(start)+6*86400000).toISOString().slice(0,10)}
  if(existing)Object.assign(existing,fields)
  else add('challenge',fields)
  return
 }
 if(route==='delete'){
 const i=entries.findIndex(e=>e.id===b.id&&e.user===uid)
 check(i>=0,'Entry unavailable',404)
 if(entries[i].kind==='challenge')canChangeChallenge(entries,entries[i],uid)
 const removed=entries.splice(i,1)[0]
 if(removed.kind==='post')data.entries=entries.filter(e=>e.kind!=='reply'||e.parent!==removed.id)
 return removed.media
 }
 if(route==='unsend'){
  const room=conversation(data,uid,b.to)
  const history=data.chats?.[room]||[]
  const index=history.findIndex(m=>m.id===b.id&&m.user===uid)
  check(index>=0,'Only your own existing messages can be unsent.',403)
  history.splice(index,1)
 }else if(route==='message'){
 const room=conversation(data,uid,b.to)
 check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=1000,'Enter 1–1,000 characters.')
 data.chats??={}
 const history=data.chats[room]??=[]
 history.push({id:randomUUID(),user:uid,text:b.text.trim(),created:Date.now()})
 }else if(route==='reply'){
 check(entries.some(e=>e.kind==='post'&&e.id===b.parent),'This post is no longer available.',404)
 check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=600,'Enter a reply of up to 600 characters.')
 add('reply',{parent:b.parent,text:b.text.trim()})
 }else if(route==='playlist'){
 check(typeof b.id==='string'&&(b.id===''||/^[a-zA-Z0-9]{22}$/.test(b.id)),'Use a Spotify playlist link.')
 data.users.find(u=>u.id===uid).playlist=b.id
 }else if(route==='avatar'){
 const u=data.users.find(u=>u.id===uid),old=u.photo
 if(b.photo){
 check(typeof b.photo==='string'&&b.photo.startsWith('avatars/'+uid+'/')&&/^avatars\/[1-4]\/[a-f0-9-]{36}$/.test(b.photo)&&b.photo!==old)
 const obj=await head(b.photo)
 check(obj.pathname===b.photo&&obj.contentType==='image/jpeg'&&obj.size<=1000000,'Use a smaller profile photo.')
 u.photo=b.photo
 u.photoVersion=randomUUID()
 }else{
 check(Number.isInteger(b.avatar)&&b.avatar>=1&&b.avatar<=8,'Choose an avatar.')
 u.avatar=b.avatar
 delete u.photo
 delete u.photoVersion
 }
 return old
 }else if(route==='plan'){
 check(Array.isArray(b.plan)&&b.plan.length===7&&b.plan.every(d=>typeof d?.title==='string'&&d.title.length<=35&&Array.isArray(d.names)&&d.names.length<=40&&d.names.every(validName)))
 const goal=b.goal||null
 check(goal===null||['muscle','fat','strength'].includes(goal),'Choose a valid training goal.')
 const valid=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max
 const plan=b.plan.map(({title,names,targets})=>{
  if(!goal)return {title,names}
  check(Array.isArray(targets)&&targets.length===names.length,'Check the exercise targets.')
  return {title,names,targets:targets.map(t=>{
   check(valid(t?.sets,30)&&((valid(t.reps,1000)&&t.seconds===undefined)||(valid(t.seconds,36000)&&t.reps===undefined)),'Check the sets, reps and times.')
   return t.seconds?{sets:t.sets,seconds:t.seconds}:{sets:t.sets,reps:t.reps}
  })}
 })
 const i=entries.findIndex(e=>e.kind==='plan'&&e.user===uid)
 if(i>=0)entries.splice(i,1)
 add('plan',{plan,...(goal?{goal}:{})})
 }else if(route==='checkin'){
 check(validToday(b.date))
 if(!entries.some(e=>e.kind==='checkin'&&e.date===b.date&&e.user===uid))add('checkin',{date:b.date})
 }else if(route==='workout'){
 check(validDate(b.date)&&Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100&&b.items.every(i=>validName(i.name)&&['kg','min'].includes(i.unit)&&[i.sets,i.reps,i.weight].every(n=>Number.isFinite(n)&&n>=0&&n<=10000)&&Number.isInteger(i.sets)&&i.sets>0&&Number.isInteger(i.reps)&&i.reps>0&&(i.unit==='kg'||i.weight>0)))
 add('workout',{date:b.date,items:b.items})
 }else if(route==='post'){
 const caption=String(b.caption||'').trim(),challengeId=b.challengeId??null,media=b.media||null
 check(!b.challenge,'Refresh RepClub to choose a crew challenge.')
 if(challengeId!==null){
  const item=entries.find(e=>e.kind==='challenge'&&e.id===challengeId)
  check(item,'This challenge is no longer available.',404)
  check(b.day===challengeDay(b.offset)&&b.day>=item.start&&b.day<=item.end,'This challenge is not active today.')
  check(!entries.some(e=>e.kind==='post'&&e.user===uid&&e.challengeId===challengeId&&e.day===b.day),'You already checked in today for this challenge.',409)
 }
 check(caption.length<=600&&(caption||media||challengeId!==null),'Add a caption, photo or video.')
 let mime=null
 if(media){
 check(typeof media==='string'&&media.startsWith('media/'+uid+'/')&&/^media\/[1-4]\/[a-f0-9-]{36}$/.test(media)&&!entries.some(e=>e.media===media))
 const obj=await head(media)
 check(obj.pathname===media&&types.includes(obj.contentType)&&obj.size<=100000000,'Upload unavailable.')
 mime=obj.contentType
 }
 add('post',{caption:caption||(!media?'Daily goal completed!':''),challengeId,media,mime,day:b.day})
 }else check(false)
}
export async function remind(day,read=readState,save=writeState,send=dispatch){
 for(let attempt=0;attempt<7;attempt++){
  const snapshot=await read()
  const data=await new Response(snapshot.stream).json()
  if(data.lastReminder===day||!targets(data,0,'reminder',{day}).length)return
  // Claim today's run before delivery so overlapping cron calls cannot send twice.
  data.lastReminder=day
  try{await save(data,snapshot.blob.etag)}
  catch(err){if(err instanceof BlobPreconditionFailedError)continue;throw err}
  return send(data,0,'reminder',{day})
 }
 check(false,'Reminder scheduling conflict',503)
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{
 const u=new URL(req.url,'https://app.local')
 const route=u.pathname.startsWith('/api/')?u.pathname.slice(5):u.searchParams.get('route')||req.query.route
 const write=req.method==='POST'
 if(route==='challenge-reminders'){
  const secret=process.env.CRON_SECRET?.trim()
  check(req.method==='GET'&&secret&&req.headers.authorization==='Bearer '+secret,'Unauthorized',401)
  await remind(challengeDay(-330))
  return res.json({ok:true})
 }
 check(!write||req.headers['x-club']==='1','Invalid request',403)
 if(write&&route==='logout'){
 res.setHeader('Set-Cookie','__Host-club=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0')
 return res.json({ok:true})
 }
 const credential=write&&route==='access'?req.body?.key:req.cookies['__Host-club']
 if(!credential&&route==='state')return res.json({locked:true})
 check(typeof credential==='string'&&/^[a-f0-9]{64}$/.test(credential),'Use your private sign-in link.',401)
 for(let n=0;n<7;n++){
 if(n)await new Promise(resolve=>setTimeout(resolve,(25+Math.random()*45)*2**(n-1)))
 const read=await readState()
 check(read?.stream,'Setup in progress',503)
 const data=await new Response(read.stream).json()
 const uid=data.keys.indexOf(hash(credential))+1
 if(!uid&&route==='state')return res.json({locked:true})
 check(uid,'Invalid sign-in link.',401)
 if(route==='access'&&write){
 res.setHeader('Set-Cookie','__Host-club='+credential+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000')
 return res.json({ok:true})
 }
 if(route==='state')return res.json(view(data,uid))
 if(req.headers['x-profile'])check(req.headers['x-profile']===String(uid),'Your profile changed. Reload RepClub.',409)
 if(route.startsWith('live/')){
  check(req.method==='GET'&&route==='live/'+uid&&data.users.some(user=>user.id===uid),'Invalid session',403)
  return await stream(res,data,uid,read.blob.etag,revision)
 }
 if(route==='push-key'&&write){
  const active=data.devices?.some(d=>d.user===uid&&d.subscription.endpoint===req.body.endpoint)
  return res.json({key:await publicKey(),active:!!active})
 }
 if(route==='test-alert'&&write){
  const device=data.devices?.find(d=>d.user===uid&&d.subscription.endpoint===req.body.endpoint)
  check(device,'Enable notifications first.')
  await deliver(device,{kind:'test',recipient:uid})
  return res.json({ok:true})
 }
 if(route==='messages'&&write)return res.json(messages(data,uid,req.body.to,req.body.before,req.body.limit))
 if(route.startsWith('avatar/')){
 const member=data.users.find(u=>u.id===Number(route.split('/')[1]))
 check(member?.photo,'Missing avatar',404)
 const photo=await get(member.photo,{access,useCache:false})
 check(photo?.stream,'Missing avatar',404)
 res.setHeader('Content-Type','image/jpeg')
 res.setHeader('Cache-Control','private, max-age=300')
 res.setHeader('Vary','Cookie')
 return res.end(Buffer.from(await new Response(photo.stream).arrayBuffer()))
 }
 if(route==='avatar-upload'&&write){
 const jpeg=req.body?.jpeg
 check(typeof jpeg==='string'&&jpeg.length<=1333336&&jpeg.startsWith('/9j/'),'Choose a smaller JPEG photo.')
 const bytes=Buffer.from(jpeg,'base64')
 check(bytes.length<=1000000&&bytes.at(-2)===255&&bytes.at(-1)===217,'Invalid profile image.')
 const media='avatars/'+uid+'/'+randomUUID()
 await put(media,bytes,{access,contentType:'image/jpeg',addRandomSuffix:false,allowOverwrite:false})
 return res.json({media})
 }
 if(route.startsWith('media/')){
 const row=data.entries.find(e=>e.kind==='post'&&e.id===Number(route.split('/')[1]))
 check(row?.media,'Missing media',404)
 return res.redirect(307,await sign(row.media,'get'))
 }
 check(write&&JSON.stringify(req.body||{}).length<60000)
 if(route==='upload'){
 check(types.includes(req.body.mime)&&data.users.some(u=>u.id===uid),'Unsupported file type.')
 const media=(req.body.avatar?'avatars/':'media/')+uid+'/'+randomUUID()
 return res.json({media,url:await sign(media,'put',req.body.mime)})
 }
 const remove=await change(data,uid,route,req.body)
 try{
 await writeState(data,read.blob.etag)
 }catch(err){if(err instanceof BlobPreconditionFailedError)continue;throw err}
 if(route==='message'||route==='unsend')publish(data)
 if(route==='message'||route==='post'||(route==='challenge'&&req.body.id==null)){
  waitUntil(dispatch(data,uid,route,req.body).catch(()=>console.error('Notification delivery unavailable')))
 }
 if(remove)await del(remove).catch(()=>console.error('Media cleanup failed'))
 return res.json({ok:true})
 }
 check(false,'Your change could not be saved after several attempts. Please retry.',409)
 }catch(e){
 if(res.headersSent){res.end();return}
 if(!e.userStatus)console.error(e.name,e.message?.split('https')[0].slice(0,120))
 res.status(e.userStatus||500).json({error:e.userStatus?e.message:'Could not save. Try again.'})
 }
}
