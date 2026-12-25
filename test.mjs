import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import worker from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_club.sql','utf8'))
const DB={prepare(q){
 const stmt=db.prepare(q)
 let args=[]
 return {bind(...a){args=a;return this},first(){return stmt.get(...args)},run(){return {meta:stmt.run(...args)}},all(){return {results:stmt.all(...args)}}}
},batch(stmts){return stmts.map(s=>s.all())}}
const media=new Map()
const BUCKET={async put(key,body){media.set(key,await new Response(body).arrayBuffer())},get(key){return {body:media.get(key),size:media.get(key).byteLength}},delete(key){media.delete(key)}}
async function request(id,route,data,custom={}){
 const body=data instanceof Blob?data:JSON.stringify(data)
 const headers={'x-club':'1',...custom}
 if(id)headers['oai-authenticated-user-id']='person'+id
 return worker.fetch(new Request('https://example.test'+route,{method:body?'POST':'GET',headers,body}),{DB,BUCKET})
}
for(const path of ['/','/icon-180.png','/app.webmanifest','/app.js'])assert.equal((await request(1,path)).status,200)
assert.equal((await request(0,'/api/state')).status,401)
for(let id=1;id<=4;id++)assert.equal((await request(id,'/api/login',{id,name:'Test '+id})).status,200)
assert.equal((await request(1,'/api/login',{id:2,name:'Duplicate'})).status,400)
assert.equal((await request(5,'/api/login',{id:4,name:'Extra'})).status,409)
const date=new Date().toISOString().slice(0,10)
const plan=Array.from({length:7},()=>({title:'Test',names:['Squat']}))
for(const [path,data] of [['plan',{plan}],['plan',{plan}],['workout',{date,items:[{name:'Squat',unit:'kg',sets:1,reps:4,weight:5}]}],['checkin',{date}]])assert.equal((await request(1,'/api/'+path,data)).status,200)
assert.equal((await request(1,'/api/post',new Blob(['test'],{type:'image/png'}),{'content-length':'4','x-caption':'Hello','x-day':date})).status,200)
const own=await (await request(1,'/api/state')).json()
assert.equal(own.entries.length,4)
const shared=await (await request(2,'/api/state')).json()
assert.equal(shared.entries.length,1)
assert.equal(shared.entries[0].caption,'Hello')
assert.equal(shared.users[0].days.length,1)
const id=shared.entries[0].id
await request(2,'/api/delete',{id})
assert.equal((await request(0,'/api/media/'+id)).status,401)
assert.equal((await request(5,'/api/media/'+id)).status,403)
assert.equal(await (await request(2,'/api/media/'+id)).text(),'test')
await request(1,'/api/delete',{id})
assert.equal(media.size,0)
console.log('Profile isolation, activity, sharing and file authorization passed.')
