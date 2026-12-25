import {view,change} from './api/index.js'
import assert from 'node:assert/strict'
const data={users:[],entries:[],seq:0}
for(let id=1;id<=4;id++)await change(data,id,'login',{id,name:'Member '+id})
await assert.rejects(change(data,1,'login',{id:2,name:'Other'}))
const date=new Date().toISOString().slice(0,10)
const plan=Array.from({length:7},()=>({title:'Push',names:['Bench Press']}))
for(const [path,b] of [['plan',{plan}],['plan',{plan}],['workout',{date,items:[{name:'Bench Press',unit:'kg',sets:3,reps:8,weight:20}]}],['checkin',{date}],['post',{caption:'Hello',day:date}]])await change(data,1,path,b)
assert.equal(view(data,1).entries.length,4)
for(let id=2;id<=4;id++){
 const state=view(data,id)
 assert.equal(state.entries.length,1)
 assert.equal(state.entries[0].caption,'Hello')
 assert.deepEqual(state.users[0].days,[date])
 await assert.rejects(change(data,id,'delete',{id:state.entries[0].id}))
}
await change(data,1,'delete',{id:view(data,1).entries[0].id})
assert.equal(view(data,2).entries.length,0)
console.log('Four profiles, privacy, workout tracking, plans and shared posts passed.')
import {messages} from './api/index.js'
const playlist='0'.repeat(22)
await change(data,1,'playlist',{id:playlist})
assert.equal(view(data,1).playlist,playlist)
assert(!JSON.stringify(view(data,2)).includes(playlist))
await assert.rejects(change(data,1,'playlist',{id:'https://example.com'}))
await change(data,1,'avatar',{avatar:7})
assert.equal(view(data,3).users[0].avatar,7)
await assert.rejects(change(data,2,'avatar',{avatar:9}))
await assert.rejects(change(data,2,'avatar',{photo:'avatars/1/1234'}))
await change(data,1,'message',{to:2,text:'Private A'})
await change(data,2,'message',{to:1,text:'Private B'})
await change(data,3,'message',{to:0,text:'Group'})
for(const uid of [1,2,3,4]){
 assert.deepEqual(messages(data,uid,0).items.map(m=>m.text),['Group'])
 assert(!JSON.stringify(view(data,uid)).includes('Private'))
}
for(const uid of [3,4]){
 assert.equal(messages(data,uid,1).items.length,0)
 assert.equal(messages(data,uid,2).items.length,0)
}
assert.deepEqual(messages(data,1,2).items,messages(data,2,1).items)
assert.equal(view(data,1).latest[2],messages(data,1,2).items.at(-1).id)
assert.equal(view(data,3).latest[2],null)
assert.equal(messages(data,1,2).items.length,2)
for(const to of [1,5,-1,'1-2',null])await assert.rejects(change(data,1,'message',{to,text:'Invalid'}))
await assert.rejects(change(data,1,'message',{to:2,text:'  '}))
for(let i=0;i<51;i++)await change(data,2,'message',{to:0,text:String(i)})
const recent=messages(data,4,0)
assert(recent.earlier)
assert.equal(recent.items.length,50)
assert.equal(messages(data,4,0,recent.items[0].id).items.length,2)
console.log('Playlist privacy, avatar validation, group membership, direct chats and pagination passed.')
