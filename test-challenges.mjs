import {change,view} from './api/index.js'
import assert from 'node:assert/strict'

const data={users:[1,2,3,4].map(id=>({id,name:'Member '+id})),entries:[],seq:0}
const now=Date.now
try{
 Date.now=()=>Date.parse('2026-12-29T20:00:00Z')
 const offset=-330
 const goal={title:'Crew challenge',goal:'Member goal',start:'2026-12-30',offset}
 const post={day:goal.start,offset,challengeId:1}
 await change(data,1,'challenge',goal)
 assert.equal(view(data,2).entries[0].end,'2027-01-05')
 await assert.rejects(change(data,2,'challenge',{...goal,id:1}))
 await assert.rejects(change(data,1,'challenge',{...goal,start:'2026-12-29'}))
 await change(data,1,'challenge',{...goal,id:1,title:'Edited goal'})
 await change(data,2,'challenge',{...goal,title:'Second goal'})
 await assert.rejects(change(data,3,'challenge',goal),/two challenges/)
 await change(data,3,'challenge',{...goal,start:'2027-01-01'})
 await assert.rejects(change(data,4,'post',{...post,challengeId:3}),/not active/)
 for(const uid of [1,2,3,4]){
  await change(data,uid,'post',post)
  await assert.rejects(change(data,uid,'post',post),/already checked/)
 }
 await change(data,1,'post',{...post,challengeId:2})
 await assert.rejects(change(data,1,'challenge',{...goal,id:1}),/check-ins/)
 await assert.rejects(change(data,1,'delete',{id:1}),/check-ins/)
 assert.equal(view(data,3).entries.filter(e=>e.challengeId===1).length,4)
 Date.now=()=>Date.parse('2027-01-05T12:00:00Z')
 await change(data,2,'post',{...post,day:'2027-01-05'})
 Date.now=()=>Date.parse('2027-01-06T12:00:00Z')
 await assert.rejects(change(data,2,'post',{...post,day:'2027-01-06'}),/not active/)
 await change(data,3,'delete',{id:3})
 await change(data,4,'challenge',{...goal,start:'2027-01-07'})
 assert.equal(data.entries[0].user,4)
 console.log('Four-member challenges, monthly limit, ownership, daily credits and year rollover passed.')
}finally{Date.now=now}
