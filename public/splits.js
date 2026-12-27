const splitKits={
 gym:['Bench Press','Incline Dumbbell Press','Lat Pulldown','Seated Cable Row','Dumbbell Shoulder Press','Lateral Raise','Hammer Curl','Triceps Pushdown','Squat','Romanian Deadlift','Leg Press','Seated Leg Curl','Hip Thrust','Standing Calf Raise'],
 dumbbells:['Dumbbell Floor Press','Push-Up','Dumbbell Row','Rear Delt Fly','Dumbbell Shoulder Press','Dumbbell Lateral Raise','Hammer Curl','Overhead Dumbbell Triceps Extension','Goblet Squat','Dumbbell Romanian Deadlift','Dumbbell Reverse Lunge','Single Leg Glute Bridge','Dumbbell Hip Thrust','Dumbbell Calf Raise'],
 body:['Push-Up','Knee Push-Up','Prone Y Raise','Bird Dog','Pike Push-Up','Plank Shoulder Tap','Dead Bug','Diamond Push-Up','Bodyweight Squat','Glute Bridge','Reverse Lunge','Single Leg Glute Bridge','Split Squat','Single Leg Calf Raise']
}
const goalNames={muscle:'Muscle gain',fat:'Fat loss',strength:'Strength'}
const goalNotes={
 muscle:'Moderate reps with extra sets for muscle growth.',
 fat:'Resistance work plus an optional walk on suggested days. Fat loss also depends on nutrition and overall activity.',
 strength:'Lower reps for main lifts and moderate reps for accessories. No max attempts required.'
}
const mainLifts=new Set(['Bench Press','Squat','Deadlift','Overhead Press','Front Squat','Trap Bar Deadlift','Dumbbell Bench Press','Barbell Row','Leg Press','Dumbbell Floor Press','Goblet Squat','Romanian Deadlift','Dumbbell Romanian Deadlift','Dumbbell Shoulder Press','Dumbbell Row','Lat Pulldown','Seated Cable Row','Hip Thrust','Dumbbell Hip Thrust','Incline Dumbbell Press'])
function savedGoal(){return entries.find(e=>e.kind==='plan'&&e.user===uid)?.goal||''}
function suggestedTarget(name,goal,items=library){
 const item=items.find(m=>m.name.toLowerCase()===name.toLowerCase())
 if(item?.unit==='min'){
  if(item.group==='Cardio')return {sets:1,seconds:goal==='fat'?600:300}
  return {sets:2,seconds:30}
 }
 const main=mainLifts.has(item?.name)
 if(goal==='strength')return {sets:main?3:2,reps:main?5:8}
 if(goal==='fat')return {sets:2,reps:main?10:12}
 return {sets:3,reps:main?8:12}
}
function targetText(t){
 if(!t)return ''
 return t.sets+' × '+(t.seconds?(t.seconds%60===0?t.seconds/60+' min':t.seconds+' sec'):t.reps+' reps')
}
function targetFields(t,i,name){
 const key=t.seconds!==undefined?'seconds':'reps'
 const field=(k,max)=>`<label>${k}<input aria-label="${esc(name)} ${k}" type="number" inputmode="numeric" min="1" max="${max}" required data-target="${i}" data-key="${k}" value="${t[k]??''}"></label>`
 return '<div class="targetFields">'+field('sets',30)+field(key,key==='seconds'?36000:1000)+'</div>'
}
function suggestWeek(selected,kit,style,goal){
 const moves=[...splitKits[kit],'Plank','Side Plank','Dead Bug','Bird Dog']
 const full=[['Full body A',8,0,2,9,14],['Full body B',10,4,3,12,16],['Full body C',8,1,2,13,15]]
 const upper=[['Upper A',0,2,4,3,7],['Lower A',8,9,10,13,14],['Upper B',1,3,5,2,6],['Lower B',10,12,11,13,15]]
 const push=[['Push',0,1,4,5,7],['Pull',2,3,6,kit==='body'?14:17,15],['Legs',8,9,10,13,14]]
 const routine=style==='full'?full:style==='upper'?upper:style==='push'?push:
  selected.length<=3?full:selected.length===4?upper:selected.length===5?[...push,...upper.slice(2)]:push
 let index=0
 return Array.from({length:7},(_,i)=>{
  if(!selected.includes(i))return {title:'Rest day',names:[]}
  const [title,...ids]=routine[index++%routine.length]
  const names=[...new Set(ids.map(id=>moves[id]))]
  if(goal==='fat')names.push('Walking')
  if(goal==='strength')names.sort((a,b)=>Number(mainLifts.has(b))-Number(mainLifts.has(a)))
  return {title,names}
 })
}
function formLink(name){
 const key=name.trim().toLowerCase()
 if(!key)return ''
 const id=Object.hasOwn(formVideos,key)&&formVideos[key]
 const href=id?'https://www.youtube.com/watch?v='+id:'https://www.youtube.com/results?search_query='+encodeURIComponent(name+' exercise proper form tutorial')
 const label=id?'Watch form':'Search YouTube'
 return `<a class="formGuide" href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${label} · ${esc(name)} on YouTube">${icon('circle-play')}${label}</a>`
}
function exerciseList(q='',group='All groups'){
 const terms=q.toLowerCase().trim().split(/[\s-]+/)
 const matches=catalog().filter(i=>(group==='All groups'||group===i.group)&&terms.every(t=>(i.name+' '+i.group+' '+(bodyAliases[i.group]||'')).toLowerCase().includes(t)))
 const groupsHere=[...new Set(matches.map(i=>i.group))]
 return groupsHere.map(g=>{
  const items=matches.filter(i=>i.group===g)
  return `<details class="bodyGroup" ${q||group!=='All groups'?'open':''}><summary>${esc(g)}<small>${items.length}</small>${icon('chevron-down')}</summary>
  ${items.map(i=>`<div class="moveItem"><div><b>${esc(i.name)}</b>${formLink(i.name)}</div><div class="moveActions">
  ${button('history:'+esc(i.name),'<span class="sr">History</span>','chart-spline','link')}
  ${button('addSplit:'+esc(i.name),'Split','plus','outline')}
  ${button('log:'+esc(i.name),'Log','','primary')}</div></div>`).join('')}</details>`
 }).join('')||'<p>No matches. Try another body part or log a custom exercise.</p>'
}
function exercises(){
 return `<section class="splitIntro"><h2>Build your split</h2><p>Get a suggested week with sets and reps for your goal, schedule and equipment.</p>
 ${button('builder','Build split','calendar-days','primary')}</section>
 <div class="line exerciseTools"><h2>Exercise library</h2>${button('custom','Custom','plus','outline')}</div>
 <input id="search" type="search" placeholder="Search exercises or body parts" aria-label="Search exercises">
 <select id="filter" aria-label="Body part"><option>All groups</option>${Object.keys(groups).concat('Custom').map(g=>'<option>'+esc(g)+'</option>').join('')}</select>
 <section id="results">${exerciseList()}</section>`
}
function builderSetup(){
 const goal=savedGoal()||'muscle'
 modal('Build my split',`<label>Start with<select id="splitBase"><option value="assist">Suggest a week</option><option value="current">My current split</option><option value="blank">A blank week</option></select></label>
 <label>My goal<select id="trainingGoal">${Object.entries(goalNames).map(([id,name])=>`<option value="${id}" ${goal===id?'selected':''}>${name}</option>`).join('')}</select></label>
 <small id="goalNote">${goalNotes[goal]}</small>
 <div id="preferences"><b>Training days</b>
 <div class="buildDays">${days.map((d,i)=>`<label><input type="checkbox" value="${i}" ${[0,2,4].includes(i)?'checked':''}><span>${d.slice(0,3)}</span></label>`).join('')}</div>
 <label>Equipment<select id="kit"><option value="gym">Full gym</option><option value="dumbbells">Dumbbells and bodyweight</option><option value="body">Bodyweight only</option></select></label>
 <label>Routine<select id="routine"><option value="auto">Match my training days</option><option value="full">Full body</option><option value="upper">Upper / lower</option><option value="push">Push / pull / legs</option></select></label></div>
 <p id="goalHelp">These are starting targets for adults. Adjust them before saving. Choose loads you can control.</p>
 ${button('draftWeek','Continue','arrow-right','primary confirm')}`)
 $('#splitBase').onchange=e=>{
  $('#preferences').hidden=e.target.value!=='assist'
  $('#goalHelp').textContent=e.target.value==='current'?'Your exercises stay the same. Choosing a different goal replaces your targets after you save.':'These are starting targets for adults. Adjust them before saving. Choose loads you can control.'
 }
 $('#trainingGoal').onchange=e=>$('#goalNote').textContent=goalNotes[e.target.value]
}
let weekDraft,editIndex,draftGoal
function draftTargets(){
 const items=catalog()
 for(const d of weekDraft){
  if(draftGoal!==savedGoal()||!d.targets)d.targets=d.names.map(name=>suggestedTarget(name,draftGoal,items))
 }
}
function startWeek(extra){
 if(extra){
  weekDraft=structuredClone(plan)
  draftGoal=savedGoal()
  if(draftGoal)draftTargets()
  reviewWeek(day,extra)
  return
 }
 const selected=[...document.querySelectorAll('.buildDays input:checked')].map(el=>+el.value)
 const base=$('#splitBase').value
 if(base==='assist'&&!selected.length){$('#error').textContent='Select at least one training day.';return}
 draftGoal=$('#trainingGoal').value
 weekDraft=base==='current'?structuredClone(plan):suggestWeek(base==='blank'?[]:selected,$('#kit').value,$('#routine').value,draftGoal)
 draftTargets()
 reviewWeek(base==='assist'?selected[0]:day)
}
function reviewWeek(i,extra=''){
 editIndex=i
 const session=weekDraft[i]
 modal('Review my split',`<div class="draftDays">${days.map((d,n)=>`<button type="button" aria-pressed="${i===n}" data-action="draftDay:${n}">${d.slice(0,3)}<small>${weekDraft[n].names.length||'–'}</small></button>`).join('')}</div>
 ${draftGoal?'<small class="goalBadge">'+goalNames[draftGoal]+' · Editable targets</small>':''}
 ${extra?'<p>Choose a day, then tap Add to include <b>'+esc(extra)+'</b>.</p>':''}
 <label>${days[i]} · Session name<input id="draftTitle" maxlength="35" value="${esc(session.title)}"></label>
 <div class="draftList">${session.names.map((name,j)=>`<div class="line"><div><b>${esc(name)}</b>${formLink(name)}</div>${button('dropMove:'+j,'<span class="sr">Remove '+esc(name)+'</span>','x','link')}</div>${session.targets?targetFields(session.targets[j],j,name):''}`).join('')||'<small>Rest day. Add an exercise to train on this day.</small>'}</div>
 ${exerciseFinder()}
 <details class="weekReview"><summary>Review all seven days</summary>${weekDraft.map((s,n)=>`<p>${daySummary(s,n)}</p>`).join('')}</details>
 <small>Saving replaces only your weekly split. Your workout history stays unchanged.</small>`,'weekPlan','Save my week')
 function daySummary(s,n){
  return '<b>'+days[n]+'</b> · '+esc(s.title)+'<br>'+s.names.map((name,j)=>esc(name)+(s.targets?' · '+targetText(s.targets[j]):'')).join('<br>')
 }
 $('#form').oninput=({target:el})=>{
  if(el.id==='draftTitle')session.title=el.value
  else if(el.dataset.target!==undefined)session.targets[+el.dataset.target][el.dataset.key]=el.value===''?null:Number(el.value)
  else return
  $('.weekReview p:nth-of-type('+(i+1)+')').innerHTML=daySummary(session,i)
 }
 $('#pick').value=extra
 bindFinder(name=>{
  if(session.names.length>=40||session.names.some(n=>n.toLowerCase()===name.toLowerCase())){
   $('#error').textContent=session.names.length>=40?'This day already has 40 exercises.':'Already on this day.'
   return false
  }
  session.names.push(name)
  session.targets?.push(suggestedTarget(name,draftGoal,catalog()))
  if(!session.title.trim()||session.title==='Rest day')session.title='Workout'
  reviewWeek(i)
 })
}
