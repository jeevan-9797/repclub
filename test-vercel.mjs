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
