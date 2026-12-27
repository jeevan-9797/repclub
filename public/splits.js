const splitKits={
 gym:['Bench Press','Incline Dumbbell Press','Lat Pulldown','Seated Cable Row','Dumbbell Shoulder Press','Lateral Raise','Hammer Curl','Triceps Pushdown','Squat','Romanian Deadlift','Leg Press','Seated Leg Curl','Hip Thrust','Standing Calf Raise'],
 dumbbells:['Dumbbell Floor Press','Push-Up','Dumbbell Row','Rear Delt Fly','Dumbbell Shoulder Press','Dumbbell Lateral Raise','Hammer Curl','Overhead Dumbbell Triceps Extension','Goblet Squat','Dumbbell Romanian Deadlift','Dumbbell Reverse Lunge','Single Leg Glute Bridge','Dumbbell Hip Thrust','Dumbbell Calf Raise'],
 body:['Push-Up','Knee Push-Up','Prone Y Raise','Bird Dog','Pike Push-Up','Plank Shoulder Tap','Dead Bug','Diamond Push-Up','Bodyweight Squat','Glute Bridge','Reverse Lunge','Single Leg Glute Bridge','Split Squat','Single Leg Calf Raise']
}
function suggestWeek(selected,kit,style){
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
  return {title,names:[...new Set(ids.map(id=>moves[id]))]}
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
 return `<section class="splitIntro"><h2>Build your split</h2><p>Choose exercises yourself or get a suggested week for your schedule and equipment.</p>
 ${button('builder','Build split','calendar-days','primary')}</section>
 <div class="line exerciseTools"><h2>Exercise library</h2>${button('custom','Custom','plus','outline')}</div>
 <input id="search" type="search" placeholder="Search exercises or body parts" aria-label="Search exercises">
 <select id="filter" aria-label="Body part"><option>All groups</option>${Object.keys(groups).concat('Custom').map(g=>'<option>'+esc(g)+'</option>').join('')}</select>
 <section id="results">${exerciseList()}</section>`
}
function builderSetup(){
 modal('Build my split',`<label>Start with<select id="splitBase"><option value="assist">Suggest a week</option><option value="current">My current split</option><option value="blank">A blank week</option></select></label>
 <div id="preferences"><b>Training days</b>
 <div class="buildDays">${days.map((d,i)=>`<label><input type="checkbox" value="${i}" ${[0,2,4].includes(i)?'checked':''}><span>${d.slice(0,3)}</span></label>`).join('')}</div>
 <label>Equipment<select id="kit"><option value="gym">Full gym</option><option value="dumbbells">Dumbbells and bodyweight</option><option value="body">Bodyweight only</option></select></label>
 <label>Routine<select id="routine"><option value="auto">Match my training days</option><option value="full">Full body</option><option value="upper">Upper / lower</option><option value="push">Push / pull / legs</option></select></label></div>
 <p>You can review and change each day before saving.</p>
 ${button('draftWeek','Continue','arrow-right','primary confirm')}`)
 $('#splitBase').onchange=e=>$('#preferences').hidden=e.target.value!=='assist'
}
let weekDraft,editIndex
function startWeek(extra){
 if(extra){
  weekDraft=structuredClone(plan)
  reviewWeek(day,extra)
  return
 }
 const selected=[...document.querySelectorAll('.buildDays input:checked')].map(el=>+el.value)
 const base=$('#splitBase').value
 if(base==='assist'&&!selected.length){$('#error').textContent='Select at least one training day.';return}
 weekDraft=base==='current'?structuredClone(plan):suggestWeek(base==='blank'?[]:selected,$('#kit').value,$('#routine').value)
 reviewWeek(base==='assist'?selected[0]:day)
}
function reviewWeek(i,extra=''){
 editIndex=i
 const session=weekDraft[i]
 modal('Review my split',`<div class="draftDays">${days.map((d,n)=>`<button type="button" aria-pressed="${i===n}" data-action="draftDay:${n}">${d.slice(0,3)}<small>${weekDraft[n].names.length||'–'}</small></button>`).join('')}</div>
 ${extra?'<p>Choose a day, then tap Add to include <b>'+esc(extra)+'</b>.</p>':''}
 <label>${days[i]} · Session name<input id="draftTitle" maxlength="35" value="${esc(session.title)}"></label>
 <div class="draftList">${session.names.map((name,j)=>`<div class="line"><div><b>${esc(name)}</b>${formLink(name)}</div>${button('dropMove:'+j,'<span class="sr">Remove '+esc(name)+'</span>','x','link')}</div>`).join('')||'<small>Rest day. Add an exercise to train on this day.</small>'}</div>
 ${exerciseFinder()}
 <details class="weekReview"><summary>Review all seven days</summary>${weekDraft.map((s,n)=>`<p><b>${days[n]}</b> · ${esc(s.title)}<br>${s.names.map(esc).join(' · ')}</p>`).join('')}</details>
 <small>Saving replaces only your weekly split. Your workout history stays unchanged.</small>`,'weekPlan','Save my week')
 $('#draftTitle').oninput=e=>{
  session.title=e.target.value
  $('.weekReview p:nth-of-type('+(i+1)+')').innerHTML='<b>'+days[i]+'</b> · '+esc(session.title)+'<br>'+session.names.map(esc).join(' · ')
 }
 $('#pick').value=extra
 bindFinder(name=>{
  if(session.names.length>=40||session.names.some(n=>n.toLowerCase()===name.toLowerCase())){
   $('#error').textContent=session.names.length>=40?'This day already has 40 exercises.':'Already on this day.'
   return false
  }
  session.names.push(name)
  if(!session.title.trim()||session.title==='Rest day')session.title='Workout'
  reviewWeek(i)
 })
}
