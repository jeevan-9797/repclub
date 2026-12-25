import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import * as webpush from 'web-push'
import {randomBytes} from 'node:crypto'
import handler,{change,revision,view,remind} from './api/index.js'
import {stream,publish} from './lib/live.js'
import {notify,targets} from './lib/push.js'

const data={users:[1,2,3,4].map(id=>({id})),entries:[],keys:['a','b','c','d']}
const channels=[]
const streams=data.users.map(({id})=>{
 const res=new EventEmitter()
 res.events=[]
 res.setHeader=()=>{}
 res.end=()=>{}
 res.write=s=>{if(s.startsWith('data:'))res.events.push(s)}
 channels.push(res)
 return stream(res,data,id,'etag',revision,async()=>({statusCode:304}))
})
await change(data,1,'message',{to:2,text:'Private test'})
publish(data)
assert.deepEqual(channels.map(c=>c.events.length),[2,2,1,1])
await change(data,2,'message',{to:0,text:'Group test'})
publish(data)
assert.deepEqual(channels.map(c=>c.events.length),[3,3,2,2])
channels.forEach(c=>c.emit('close'))
await Promise.all(streams)
assert(!JSON.stringify(channels[0].events).includes('Private test'))
const signing=webpush.generateVAPIDKeys()
for(const {id} of data.users){
 const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/test'+id,keys:{p256dh:webpush.generateVAPIDKeys().publicKey,auth:randomBytes(16).toString('base64url')}}
 await change(data,id,'subscription',{subscription})
 await change(data,id,'subscription',{subscription})
}
assert.equal(data.devices.length,4)
assert(!JSON.stringify(view(data,1)).includes('fcm.googleapis.com'))
for(const endpoint of ['https://wrong.example/x','https://fcm.googleapis.com.invalid/x','http://web.push.apple.com/x','https://fcm.googleapis.com@invalid.example/x']){
 await assert.rejects(change(data,1,'subscription',{subscription:{...data.devices[0].subscription,endpoint}}))
}
assert.deepEqual(targets(data,1,'checkin',{}),[])
const day='2026-12-31'
const alerts=[]
await notify(data,1,'challenge',{start:day,title:'Private'},async(d,p)=>alerts.push(p))
assert.deepEqual(alerts,[1,2,3,4].map(recipient=>({kind:'challenge',recipient,month:'2026-12'})))
assert.deepEqual(targets(data,1,'challenge',{id:1}),[])
const crew=structuredClone(data)
const due=()=>targets(crew,0,'reminder',{day}).map(d=>d.user)
crew.entries.push({kind:'challenge',id:7,start:'2027-01-01',end:'2027-01-07'},
 {kind:'challenge',id:8,start:'2026-12-24',end:'2026-12-30'})
assert.deepEqual(due(),[])
crew.entries.push({kind:'challenge',id:9,start:day,end:'2027-01-06'},
 {kind:'challenge',id:10,start:'2026-12-25',end:day},
 {kind:'post',user:1,challengeId:9,day},{kind:'post',user:1,challengeId:10,day},
 {kind:'post',user:2,challengeId:9,day},{kind:'post',user:2,challengeId:10,day:'2026-12-30'})
assert.deepEqual(due(),[2,3,4])
const reminders=[]
const run=()=>remind(day,async()=>({stream:JSON.stringify(crew),blob:{etag:'a'}}),
 async next=>Object.assign(crew,next),
 (...args)=>notify(...args,async(d,p)=>reminders.push(p)))
await run()
await run()
assert.deepEqual(reminders,[2,3,4].map(recipient=>({kind:'reminder',recipient})))
let status
await handler({url:'/api/challenge-reminders',method:'GET',headers:{}},
 {setHeader(){},status(code){status=code;return this},json(){}})
assert.equal(status,401)
console.log('All-member challenge alerts, scheduled reminder targeting, deduplication and cron authorization passed.')
for(const [route,to,recipients] of [['message',2,[2]],['message',0,[2,3,4]],['post',undefined,[2,3,4]]]){
 const sent=[]
 const expired=await notify(data,1,route,{to,text:'secret',caption:'secret'},async(device,payload)=>{
  const req=webpush.generateRequestDetails(device.subscription,JSON.stringify(payload),{vapidDetails:{...signing,subject:'https://repclub-four-jv26.vercel.app'},urgency:'high',TTL:3600,timeout:8000})
  assert(req.body.length>0)
  assert(!JSON.stringify(payload).includes('secret'))
  sent.push(device.user)
  if(device.user===2)throw Object.assign(Error('Gone'),{statusCode:410})
 })
 assert.deepEqual(sent,recipients)
 assert.equal(expired.length,1)
}
const endpoint=data.devices[1].subscription.endpoint
await change(data,1,'subscription',{endpoint})
assert.equal(data.devices.length,4)
await change(data,2,'subscription',{endpoint})
assert.equal(data.devices.length,3)
console.log('Live events, DM isolation, notification routing, encrypted payload generation and unsubscription passed.')
