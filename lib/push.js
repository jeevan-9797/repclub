import * as webpush from 'web-push'
import {get,put} from '@vercel/blob'

const access='private',file='club/webpush.json'
let cached
async function loadKeys(){
 const read=async()=>{
  const r=await get(file,{access,useCache:false})
  return r?.stream?new Response(r.stream).json():null
 }
 const stored=await read()
 if(stored)return stored
 const keys=webpush.generateVAPIDKeys()
 try{
  await put(file,JSON.stringify(keys),{access,allowOverwrite:false,addRandomSuffix:false,contentType:'application/json'})
  return keys
 }catch(e){
  const other=await read()
  if(other)return other
  throw e
 }
}
async function keys(){
 cached??=loadKeys().catch(e=>{cached=null;throw e})
 return cached
}
export async function publicKey(){return (await keys()).publicKey}

function validEndpoint(value){
 if(typeof value!=='string'||value.length>2048)return false
 try{
  const url=new URL(value)
  const allowed=['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com','push.services.mozilla.com']
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&url.pathname.length>1&&
   (allowed.includes(url.hostname)||url.hostname.endsWith('.notify.windows.com')||url.hostname.endsWith('.push.apple.com'))
 }catch{return false}
}
function fail(message){throw Object.assign(Error(message),{userStatus:400})}
export function setSubscription(data,uid,{subscription,endpoint}){
 const target=subscription?.endpoint??endpoint
 if(!validEndpoint(target))fail('This browser’s notification service is unsupported.')
 const list=data.devices||[]
 if(!subscription){
  data.devices=list.filter(d=>d.user!==uid||d.subscription.endpoint!==target)
  return
 }
 const {p256dh,auth}=subscription.keys||{}
 if(!/^[\w-]{87}=?$/.test(p256dh)||!/^[\w-]{22}(==)?$/.test(auth))fail('Invalid subscription. Enable notifications again.')
 const others=list.filter(d=>d.subscription.endpoint!==target)
 const own=others.filter(d=>d.user===uid).slice(-5)
 data.devices=[...others.filter(d=>d.user!==uid),...own,{user:uid,subscription:{endpoint:target,keys:{auth,p256dh}}}]
}
export function targets(data,uid,route,b){
 if(route==='challenge')return b.id==null?(data.devices||[]):[]
 if(route==='reminder'){
  const active=data.entries.filter(e=>e.kind==='challenge'&&e.start<=b.day&&b.day<=e.end)
  const posts=data.entries.filter(e=>e.kind==='post'&&e.day===b.day)
  return (data.devices||[]).filter(d=>active.some(c=>!posts.some(p=>p.user===d.user&&p.challengeId===c.id)))
 }
 if(route!=='message'&&route!=='post')return []
 return (data.devices||[]).filter(d=>d.user!==uid&&(route==='post'||b.to===0||d.user===b.to))
}
export function notice(uid,route,b,recipient){
 if(route==='challenge')return {kind:route,recipient,month:b.start.slice(0,7)}
 if(route==='reminder')return {kind:route,recipient}
 const kind=route==='post'?'feed':b.to===0?'group':'direct'
 return {kind,recipient,room:kind==='direct'?uid:0}
}
export async function deliver(device,payload){
 const vapidDetails={subject:'https://repclub-four-jv26.vercel.app',...await keys()}
 await webpush.sendNotification(device.subscription,JSON.stringify(payload),{TTL:3600,urgency:'high',timeout:8000,vapidDetails})
}
export async function notify(data,uid,route,b,send=deliver){
 const expired=[]
 await Promise.all(targets(data,uid,route,b).map(async d=>{
  try{await send(d,notice(uid,route,b,d.user))}
  catch(err){
   if([404,410].includes(err.statusCode))expired.push(d.subscription.endpoint)
   else console.error('Push delivery failed',err.statusCode||'unavailable')
  }
 }))
 return expired
}
