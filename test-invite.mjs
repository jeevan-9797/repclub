import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'

// Run the entire classic browser script so a global named "history" cannot
// silently break direct links while the manual sign-in form still works.
const key='e'.repeat(64)
const calls=[]
const nativeHistory={replaceState(a,b,url){calls.push(url)}}
const fake={addEventListener(){}}
const browser={FormData,
 history:nativeHistory,location:{hash:'#join='+key},addEventListener(){},
 document:{...fake,querySelector(){return fake}},
 setInterval(){},setTimeout(){},clearTimeout(){},lucide:{createIcons(){}},
 async fetch(url,options){
  calls.push(url)
  if(url==='/api/access')assert.equal(JSON.parse(options.body).key,key)
  return Response.json(url==='/api/access'?{ok:true}:{locked:true})
 }
}
browser.window=browser
vm.createContext(browser)
vm.runInContext(fs.readFileSync('public/app.js','utf8'),browser)
await new Promise(resolve=>setImmediate(resolve))
assert.equal(browser.history,nativeHistory)
assert.deepEqual(calls,['/','/api/access','/api/state'])
console.log('Direct invitation sign-in and browser history passed.')

const changeFor=(values,unit='kg')=>browser.periodChange(values.map((value,i)=>({d:'2026-01-0'+(i+1),value})),unit)
assert.match(changeFor([40,65,50]),/\+10 kg · \+25%/)
assert.match(changeFor([60,57.5]),/-2.5 kg · -4.17%/)
assert.match(changeFor([8,8],'reps'),/0 reps · 0%/)
assert.match(changeFor([0,5]),/\+5 kg · No % from zero/)
assert.match(changeFor([20,30],'min'),/\+10 min · \+50%/)
assert.match(changeFor([0]),/One day logged/)
assert.match(changeFor([]),/No logs/)
console.log('Period changes, zero baselines and missing history passed.')

const standings=(logs,byChange)=>Array.from(browser.rankExercise(
 logs.map((values,u)=>({u,points:values.map(value=>({value}))})),byChange
),({u,score,rank})=>[u,score,rank])
const logs=[[80,100,84],[40,60],[50,75],[100]]
assert.deepEqual(standings(logs,false),[[0,100,1],[3,100,1],[2,75,3],[1,60,4]])
assert.deepEqual(standings(logs,true),[[1,50,1],[2,50,1],[0,5,3],[3,null,null]])
assert.deepEqual(standings([[0,10],[],[50,45],[30,30]],true),[[3,0,1],[2,-10,2],[0,null,null],[1,null,null]])
assert.deepEqual(standings([[],[0],[25,20]],false),[[2,25,1],[1,0,2],[0,null,null]])
console.log('Exercise leaderboards, tied places and unranked members passed.')

const members=[1,2,3,4].map(id=>({id}))
const daily=(values,body=false)=>Object.fromEntries(values.map((n,i)=>['2026-01-0'+(i+1),{weight:[body?0:n,1],reps:[0,n]}]))
const combined=[
 {name:'Bench',unit:'kg',daily:{1:daily([40,45,60]),2:daily([80,100]),3:daily([0,10]),4:daily([20])}},
 {name:'Run',unit:'min',daily:{1:daily([20,15]),2:daily([20,25])}},
 {name:'Push-up',unit:'kg',daily:{3:daily([8,10],true)}}
]
const overall=cutoff=>Array.from(browser.overallScores(members,combined,cutoff),r=>[r.u.id,r.score,r.rank,r.parts.length])
assert.deepEqual(overall(''),[[2,25,1,2],[3,25,1,1],[1,12.5,3,2],[4,null,null,0]])
assert.deepEqual(overall('2026-01-02'),[[1,33.33,1,1],[2,null,null,0],[3,null,null,0],[4,null,null,0]])
console.log('Overall ranking, period boundaries, mixed units, declines and equal weighting passed.')

const press=(weight,reps,sets=1)=>({name:'Bench Press',unit:'kg',weight,reps,sets})
const sessions=browser.sessionBests([
 {date:'2026-01-03',items:[press(60,8,3),press(50,15),press(60,6)]},
 {date:'2026-01-03',items:[press(60,7),press(40,10)]},
 {date:'2026-01-01',items:[press(62.5,4)]}
])
assert.equal(sessions.length,1)
assert.deepEqual(Array.from(sessions[0].sessions,s=>[s.weight,s.reps]),[[60,8],[60,7],[62.5,4]])
assert.equal(sessions[0].best.weight,62.5)
assert.equal(browser.sessionBests([{items:[press(0,8),press(0,12)]}])[0].best.reps,12)
console.log('Per-session strength records, paired reps and bodyweight sets passed.')

vm.runInContext(`
 dates()
 uid=1
 me={days:[week[0]]}
 workouts=[{date:week[0],items:[{name:'Bench Press',unit:'kg',weight:60,reps:8,sets:3}]}]
 entries=[1,1,2].map(user=>({user,kind:'post',day:user===1?week[0]:week[1]}))
`,browser)
assert.equal(browser.ringSvg([0,0,0]).match(/stroke="none"/g).length,3)
assert.equal(browser.progressCard(vm.runInContext('workouts',browser)).match(/1 \/ 7/g).length,3)
assert.match(browser.arcGauge(vm.runInContext('workouts',browser)),/3<\/b><span>Strength sets/)
assert.equal(browser.weekStrip().match(/data-action="day:/g).length,7)
assert.doesNotMatch(browser.weekStrip(),/data-action="next"/)
console.log('Weekly rings, gauge and calendar passed.')

for(const file of ['library','splits'])vm.runInContext(fs.readFileSync('public/'+file+'.js','utf8'),browser)
const moves=vm.runInContext('library',browser)
const byName=new Map(moves.map(m=>[m.name,m]))
assert.equal(byName.size,moves.length)
assert(moves.length>=268)
for(const move of moves){
 assert(move.name.length<=55)
 assert.match(browser.formLink(move.name),/youtube\.com\/watch\?v=[\w-]{11}"/)
}
assert.match(browser.formLink('Own lift & row'),/results\?search_query=Own%20lift%20%26%20row/)
for(const name of ['Plank','Running','Wall Sit','Farmer Carry','Dead Hang','Battle Ropes'])assert.equal(byName.get(name).unit,'min')
for(const kit of ['gym','body','dumbbells']){
 for(const routine of ['auto','full','upper','push']){
  for(let count=1;count<=7;count++){
   const chosen=[0,2,4,6,1,3,5].slice(0,count)
   const week=browser.suggestWeek(chosen,kit,routine)
   assert.equal(week.length,7)
   week.forEach(({names},i)=>{
    assert.equal(names.length,chosen.includes(i)?5:0)
    assert.equal(new Set(names).size,names.length)
    for(const name of names)assert(byName.has(name),name)
   })
  }
 }
}
console.log('Exercise library, YouTube link formats, equipment and 84 split combinations passed.')
for(const goal of ['muscle','fat','strength']){
 for(const kit of ['gym','body','dumbbells']){
  for(const routine of ['auto','full','upper','push']){
   for(let count=1;count<=7;count++){
    const week=browser.suggestWeek([0,2,4,6,1,3,5].slice(0,count),kit,routine,goal)
    for(const session of week.filter(d=>d.names.length)){
     assert.equal(session.names.includes('Walking'),goal==='fat')
     for(const name of session.names){
      const target=browser.suggestedTarget(name,goal)
      assert(target.sets>0)
      assert(byName.get(name).unit==='min'?target.seconds>0:target.reps>0)
     }
    }
   }
  }
 }
}
assert.equal(browser.suggestedTarget('Bench Press','strength').reps,5)
assert.equal(browser.suggestedTarget('Bench Press','muscle').reps,8)
assert.equal(browser.suggestedTarget('Walking','fat').seconds,600)
console.log('252 goal, schedule, routine and equipment combinations passed.')
