const $=s=>document.querySelector(s),app=$('#app'),dialog=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons()
const preset=n=>n<=4?'<img class="avatar" alt="" src="/'+n+'.svg">':'<span class="avatar mascot">'+['🐯','🦊','🐼','🐻'][n-5]+'</span>'
function avatar(id){
 const member=users?.find(u=>u.id===id)
 return member?.photoVersion?'<img class="avatar" data-fallback="'+(member.avatar||id)+'" alt="" src="/api/avatar/'+id+'?v='+esc(member.photoVersion)+'">':preset(member?.avatar||id)
}
document.addEventListener('error',e=>{
 const el=e.target
 if(el.matches?.('img[data-fallback]'))el.outerHTML=preset(Number(el.dataset.fallback))
},true)
const button=(a,label,i='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+a+'">'+(i?icon(i):'')+label+'</button>'
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const iso=d=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
const dateAt=n=>{let d=new Date();d.setDate(d.getDate()+n);return iso(d)}
const fmt=(s,options={month:'short',day:'numeric'})=>new Date(s+'T12:00').toLocaleDateString('en-US',options)
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
let today,day,month,week,db,preview,uid,users,entries,workouts,plan,me,active,page='Dashboard',offset=0,personalKey='',exercise='',selectedDay,draft,rows,profile,toastTimer
const pages={'Dashboard':'layout-dashboard','My split':'calendar-days','Exercises':'dumbbell','Progress':'chart-no-axes-combined','Crew feed':'users','Challenges':'trophy'}
const starter=[['Push day','Bench Press','Overhead Press','Incline Dumbbell Press','Lateral Raise','Triceps Pushdown'],['Pull day','Lat Pulldown','Barbell Row','Face Pull','Hammer Curl'],['Leg day','Squat','Leg Press','Romanian Deadlift','Leg Curl','Standing Calf Raise'],['Rest day'],['Upper body','Bench Press','Seated Cable Row','Dumbbell Shoulder Press','Bicep Curl'],['Lower body','Deadlift','Goblet Squat','Hip Thrust','Leg Extension'],['Rest day']].map(([title,...names])=>({title,names}))
async function api(route,data){
 const headers={'x-club':'1','content-type':'application/json'}
 if(uid)headers['x-profile']=String(uid)
 if(data instanceof FormData){
  const file=data.get('file')
  let media=null
  if(file.size){
   const upload=await api('upload',{mime:file.type})
   const result=await fetch(upload.url,{method:'PUT',headers:{'content-type':file.type},body:file})
   if(!result.ok)throw Error('Upload failed. Please try again.')
   media=upload.media
  }
  data={media,caption:data.get('caption'),day:dateAt(0),offset:new Date().getTimezoneOffset(),challengeId:Number(data.get('challengeId'))||null}
 }
 const body=JSON.stringify(data)
 let r=await fetch('/api/'+route,data?{method:'POST',headers,body}:{})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Session expired or upload unavailable. Reload to sign in again.')
 let b=await r.json();if(!r.ok)throw Error(b.error);return b
}
function toast(s){$('#toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',3500)}
function dates(){today=dateAt(0);day=(new Date().getDay()+6)%7;month=new Date().getMonth();week=days.map((_,i)=>dateAt(i-day+offset*7))}
async function load(){
 dates();db=await api('state');preview=false
 if(db.locked){
  uid=null
  app.innerHTML='<div class="gate">'+brand()+'<h2>Sign in to RepClub</h2><p>Scan your personal QR code with your camera or paste your private link below. Each member has a different link.</p><label>Personal link<input id="accessKey" type="password" autocomplete="off" placeholder="Paste your full RepClub link"></label>'+button('access','Sign in','lock','primary confirm')+'<div role="alert" id="error"></div><details><summary>Missing your link?</summary><p>Ask Jeevan for your RepClub link or QR code. GitHub and ChatGPT invitations won’t sign you in here.</p></details>'+installHelp()+'</div>'
  icons();return
 }
 ;({uid,users,entries}=db)
 if(!uid){app.innerHTML='<div class="gate">'+brand()+'<h2>Join your crew</h2><p>Your spot is reserved. Tap your avatar to add your name.</p>'+profiles()+installHelp()+'</div>';icons();return}
 me=users.find(u=>u.id===uid)
 workouts=entries.filter(e=>e.kind==='workout').sort((a,b)=>b.date.localeCompare(a.date))
 plan=entries.find(e=>e.kind==='plan')?.plan||structuredClone(starter)
 active=me.days.includes(today)
 render()
}
function streak(u){let i=u.days.includes(today)?0:1,start=i;while(u.days.includes(dateAt(-i)))i++;return i-start}
function brand(){return '<div class="brand"><img src="/mark.svg?v=orange1">RepClub</div>'}
function profiles(){
 return button('profile:'+db.slot,avatar(db.slot)+'Set up my profile','','member')
}
let installer
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e;document.querySelectorAll('.install').forEach(b=>b.hidden=false)})
function installHelp(){
 const instructions=matchMedia('(display-mode: standalone)').matches||navigator.standalone?'<p>RepClub is installed.</p>':'<h3>Install on your phone</h3><p>On iPhone, open this page in Safari, tap Share, then Add to Home Screen. Keep Open as Web App on.</p><p>On Android, open the Chrome menu and choose Add to Home screen, then Install.</p><button type="button" class="primary install" data-action="install" '+(installer?'':'hidden')+'>Install RepClub</button>'
 return instructions+(db.locked?'':button('logout','Sign out','log-out','outline'))
}
let splitOwner=0
if(Object.hasOwn(pages,window.history.state?.section))page=window.history.state.section
function go(name,fromBack=false,weekOffset=0){
 if(!fromBack){
  if(name==='Dashboard'&&window.history.state?.section){window.history.back();return}
  if(name!=='Dashboard'){
   const method=window.history.state?.section?'replaceState':'pushState'
   window.history[method]({section:name},'','/')
  }
 }
 selectedMonth='';page=name;offset=weekOffset;splitOwner=0;dates();render();window.scrollTo(0,0)
 if(name==='Challenges'||name==='Progress')refresh().catch(showError)
}
window.addEventListener('popstate',event=>{
 if(!uid)return
 if(dialog.open)dialog.close()
 go(Object.hasOwn(pages,event.state?.section)?event.state.section:'Dashboard',true)
})
function render(){
 const views={'Dashboard':dashboard,'My split':split,'Exercises':exercises,'Progress':progress,'Crew feed':feed,'Challenges':challenge}
 const greeting=page==='Dashboard'?`<div class="greet">${avatar(uid)}<div><small>Hi ${esc(me.name)} 👋</small><h1>Build Better <em>Habits</em></h1></div></div>`:`<h1>${page}</h1>`
 app.innerHTML=`<aside>${brand()}<nav>${Object.entries(pages).map(([p,i])=>button('go:'+p,'<span>'+p+'</span>',i,p===page?'selected':'')).join('')}</nav>
 <div class="bottom">${preview?button('profiles','Set up your crew','user-plus','setup'):button('profiles','Settings','settings')}
 ${button('profiles',avatar(uid)+'<span>'+esc(me.name)+'<small>'+(preview?'Preview mode':'My profile')+'</small></span>'+icon('chevrons-up-down'),'','member')}</div></aside>
 <main><header>${greeting}<div class="date">${icon('calendar-days')}${fmt(today,{weekday:'long',month:'long',day:'numeric'})}</div>${button('alerts','<span class="sr">Notifications</span>','bell','bellButton')}${button('chat:0','Chat','messages-square','chatOpen')}${button('profiles','<span class="sr">Settings</span>','settings','mobile gear')}</header>
 ${preview?'<div class="preview">'+button('profiles','Preview · Set up crew','user-plus')+'</div>':''}
 ${views[page]()}</main>`
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-label',b.textContent))
 icons();landscape();if(typeof updateBadge==="function")updateBadge()
 window.dispatchEvent(new Event('club-ready'))
}
function weekStrip(){
 const label=fmt(week[0])+' – '+fmt(week[6],{month:'short',day:'numeric',year:'numeric'})
 const pills=week.map((d,i)=>{
  const isNow=d===today
  const hasLog=me.days.includes(d)||workouts.some(w=>w.date===d)
  const dayNum=String(Number(d.slice(-2))).padStart(2,'0')
  return `<button type="button" class="dayPill ${isNow?'today':''} ${hasLog?'active':''}" data-action="day:${d}" ${d>today?"disabled":""} aria-label="${days[i]} ${fmt(d)}"><span>${days[i].slice(0,3)}</span><b>${dayNum}</b></button>`
 }).join('')
 return `<div class="weekWrap"><div class="weekHead">${button('prev','<span class="sr">Previous week</span>','chevron-left','weekNav')}<strong>${label}</strong>${offset<0?button('next','<span class="sr">Next week</span>','chevron-right','weekNav'):'<span class="weekNav"></span>'}</div><div class="weekStrip">${pills}</div></div>`
}
function ringSvg(pcts){
 const specs=[[72,11,'#ff3b6b',pcts[0]],[54,11,'#22d3ee',pcts[1]],[36,11,'#facc15',pcts[2]]]
 const rings=specs.map(([r,sw,color,p])=>{
  const c=2*Math.PI*r,clamped=Math.max(0,Math.min(1,p||0))
  return `<circle cx="88" cy="88" r="${r}" fill="none" stroke="var(--line)" stroke-width="${sw}"/><circle cx="88" cy="88" r="${r}" fill="none" stroke="${clamped?color:'none'}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(clamped*c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 88 88)"/>`
 }).join('')
 return `<svg class="concentric" viewBox="0 0 176 176" aria-hidden="true">${rings}</svg>`
}
function progressCard(ws){
 const counts=[week.filter(d=>me.days.includes(d)).length,new Set(ws.map(w=>w.date)).size,new Set(entries.filter(e=>e.kind==='post'&&e.user===uid&&week.includes(e.day)).map(e=>e.day)).size]
 const labels=['Active days','Workout days','Days shared']
 const icons=['footprints','dumbbell','camera']
 const colors=['#ff3b6b','#22d3ee','#facc15']
 return `<section class="dailyCard"><div class="line dailyHead"><div class="dailyTitle"><div class="tile orange">${icon('bar-chart-3')}</div><div><h2>Weekly progress</h2><small>${fmt(week[0])} – ${fmt(week[6])}</small></div></div>${button('seeWeek','View all','','link accentLink')}</div>
 <div class="dailyBody">${ringSvg(counts.map(n=>n/7))}<div class="ringStats">${counts.map((n,i)=>`<div class="ringStat"><small><span style="color:${colors[i]}">${icon(icons[i])}</span>${labels[i]}</small><b>${n} / 7</b><div class="miniBar"><i style="width:${100*n/7}%;background:${colors[i]}"></i></div></div>`).join('')}</div></div></section>`
}
function arcGauge(ws){
 const total=week.filter(d=>me.days.includes(d)).length
 const pct=total/7
 const rows=[{r:118,n:37},{r:104,n:33},{r:90,n:29},{r:76,n:25}]
 let dots=''
 for(const {r,n} of rows){
  for(let k=0;k<n;k++){
   const t=k/(n-1),ang=Math.PI*(1-t)
   const x=(145+r*Math.cos(ang)).toFixed(1),y=(142-r*Math.sin(ang)).toFixed(1)
   const on=k<Math.round(n*pct)
   dots+=`<circle cx="${x}" cy="${y}" r="${on?4.1:3.6}" fill="${on?'#ff6a13':'var(--line)'}"/>`
  }
 }
 const sets=ws.flatMap(w=>w.items).reduce((a,i)=>a+(i.unit==='kg'?i.sets:0),0)
 const moves=sessionBests(ws).length
 return `<section class="gaugeCard"><div class="dailyTitle"><div class="tile orange">${icon('zap')}</div><div><h2>Weekly activity</h2><small>${fmt(week[0])} – ${fmt(week[6])}</small></div></div>
 <div class="arcWrap"><svg viewBox="0 0 290 160" class="arcSvg" aria-hidden="true">${dots}</svg><div class="arcCenter"><strong>${total}/7</strong><small>Active days</small></div></div>
 <div class="arcFoot"><div><b>${ws.length}</b><span>Workouts</span></div><div><b>${sets}</b><span>Strength sets</span></div><div><b>${moves}</b><span>Exercises</span></div></div></section>`
}
function stat(i,c,label,value,unit,foot){return `<section class="stat"><div class="tile ${c}">${icon(i)}</div><div><small>${label}</small><strong>${value} <em>${unit}</em></strong><small>${foot}</small></div></section>`}
function dashboard(){
 let d=plan[day],ws=workouts.filter(w=>week.includes(w.date)),s=streak(me)
 return `${weekStrip()}
 ${progressCard(ws)}
 <div class="sectionHead"><h2>Today’s Workout</h2>${button('go:My split','See All','','link accentLink')}</div>
 <div class="hero"><canvas width="2200" height="520"></canvas><div class="copy"><div class="eyebrow"><b></b> TRAINING PLAN</div>
 <h2>${esc(d.title||'Rest day')}</h2><p>${d.names.length?d.names.length+' exercises':'Recovery'} <span>•</span> ${days[day]} ${button('go:My split','View split','arrow-up-right','link')}</p>
 <div class="actions">${button('workout','Log workout','plus','primary')}${button('check',active?'Checked in':'Gym check-in',active?'check-check':'map-pin','glass')}</div></div></div>
 <div class="sectionHead"><h2>Quick Stats</h2>${button('go:Progress','See All','','link accentLink')}</div>
 <div class="stats">${stat('flame','orange','Current streak',s,s===1?'day':'days',active?'Active today':'Check in today')}${stat('dumbbell','violet','Workouts',ws.length,'',offset?'Selected week':'This week')}${stat('calendar-check','blue','Active days',week.filter(d=>me.days.includes(d)).length,'/ 7',offset?'Selected week':'This week')}</div>
 ${musicBar()}
 <div class="grid"><section><div class="line"><h2>Weekly activity</h2>${button('go:Progress','Progress','arrow-up-right','link')}</div>${chart()}</section>
 <section><div class="line"><h2>My crew</h2>${button('go:Crew feed','Feed','arrow-up-right','link')}</div>${crew()}</section></div>
 ${challengeCard()}`
}
function crew(){return [1,2,3,4].map(id=>{let u=users.find(u=>u.id===id);return `<div class="person">${avatar(id)}<div>${esc(u?.name||'Open spot')} ${id===uid?'<small>(You)</small>':''}<small class="status ${u?.days.includes(today)?'yes':''}">${!u?'Available at sign-in':u.days.includes(today)?'Checked in':'Not checked in'}</small></div>${u?'<b>'+icon('flame')+streak(u)+'</b>':''}</div>`}).join('')}
function chart(){
 const data=week.map(d=>workouts.filter(w=>w.date===d).length)
 const max=Math.max(...data,4),step=Math.pow(10,Math.floor(Math.log10(max/4))),cap=Math.ceil(max/(4*step))*4*step
 return `<div class="line sub"><small>Workouts</small><small>${fmt(week[0])} – ${fmt(week[6])}</small></div>
 <div class="chart">${[0,1,2,3,4].map(i=>'<div class="rule" style="bottom:'+i*25+'%"><small>'+num(cap*i/4)+'</small></div>').join('')}${data.map((n,i)=>`<div class="bar"><div style="height:${100*n/cap}%" tabindex="0" aria-label="${days[i]} ${num(n)}" data-value="${num(n)}"></div><small class="${week[i]===today?'now':''}">${days[i].slice(0,3)}</small></div>`).join('')}</div>`
}
function split(){
 const owner=users.find(u=>u.id===splitOwner)||me
 const mine=owner.id===uid,saved=db.splits?.[owner.id],weekPlan=mine?plan:saved||starter
 return '<div class="splitMembers">'+[me,...users.filter(u=>u.id!==uid)].map(u=>button('split:'+u.id,avatar(u.id)+'<span>'+esc(u.id===uid?'You':u.name)+'</span>','',owner.id===u.id?'chosen':'')).join('')+'</div>'+
 '<div class="line"><p>'+(mine?'Your crew can see this plan. Only you can edit it.':esc(owner.name)+' · '+(saved?'Weekly split':'Starter split')+' · View only')+'</p>'+(mine?button('workout','Log workout','plus','primary'):'')+'</div>'+
 (mine?'<div class="line goalLine"><b>'+esc(goalNames[savedGoal()]||'Training goal')+'</b>'+button('goalSetup',savedGoal()?'Change goal':'Set goal','target','outline')+'</div>':'')+
 weekPlan.map((d,i)=>`<section class="line"><div><small>${days[i]}${day===i?' · Today':''}</small><h2>${esc(d.title)}</h2><p>${d.names.map((name,j)=>esc(name)+(d.targets?' · <b>'+targetText(d.targets[j])+'</b>':'')).join(d.targets?'<br>':' · ')||'No exercises planned'}</p></div>${mine?button('edit:'+i,'Edit','pencil','outline'):''}</section>`).join('')
}
function catalog(){return [...library,...Array.from(new Set([...workouts.flatMap(w=>w.items.map(i=>i.name)),...plan.flatMap(d=>d.names)])).filter(n=>!library.some(i=>i.name===n)).map(name=>({name,group:'Custom',unit:workouts.flatMap(w=>w.items).find(i=>i.name===name)?.unit||'kg'}))]}
function workoutHistory(ws){return ws.map(w=>`<div class="record"><div class="line"><b>${fmt(w.date,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</b>${button('delete:'+w.id,'','trash-2')}</div>${w.items.filter(i=>!exercise||i.name===exercise).map(i=>'<p>'+esc(i.name)+' · '+(i.unit==='kg'?i.sets+' × '+i.reps+' reps · '+i.weight+' kg':i.weight+' min')+'</p>').join('')}</div>`).join('')||'<p>No sessions logged yet.</p>'}
let diary=''
let comparison='workouts'
let comparisonTab='week',selectedLift='kg:bench press'
let trendMetric='weight',trendDays=0,trendDate='',trendFocus=0
const liftKey=lift=>(lift.unit==='min'?'min:':'kg:')+lift.name.toLowerCase()
function rawPercent(points){
 if(points.length<2||points[0].value===0)return null
 const start=points[0].value
 const diff=Math.round((points.at(-1).value-start)*100)/100
 return 100*diff/start
}
const roundedScore=n=>n===null?null:Number(n.toFixed(2))
const changePercent=points=>roundedScore(rawPercent(points))
function rankExercise(series,byChange){
 return rankScores(series.map(({u,points})=>{
  const peak=points.reduce((best,p)=>!best||p.value>=best.value?p:best,null)
  return {u,points,peak,score:byChange?changePercent(points):peak?.value??null}
 }))
}
function rankScores(rows){
 rows.sort((a,b)=>a.score===null?Number(b.score!==null):b.score===null?-1:b.score-a.score)
 let rank=0
 return rows.map((row,i)=>{
  if(!i||row.score!==rows[i-1].score)rank=i+1
  return {...row,rank:row.score===null?null:rank}
 })
}
function overallScores(members,lifts,cutoff){
 return rankScores(members.map(u=>{
  const parts=[]
  for(const lift of lifts){
   const log=lift.daily?.[u.id]||{}
   const dates=Object.keys(log).filter(d=>d>=cutoff).sort()
   if(dates.length<2)continue
   const bodyweight=lift.unit==='kg'&&dates.every(d=>log[d].weight[0]===0)
   const value=d=>bodyweight?log[d].reps[1]:log[d].weight[0]
   const start=value(dates[0]),end=value(dates.at(-1))
   const percent=rawPercent([{value:start},{value:end}])
   if(percent!==null)parts.push({name:lift.name,unit:bodyweight?'reps':lift.unit,start,end,percent})
  }
  const score=parts.length?roundedScore(parts.reduce((sum,p)=>sum+p.percent,0)/parts.length):null
  return {u,parts,score}
 }))
}
function periodPicker(){
 return `<select id="trendDays" aria-label="Comparison period">${[30,90,0].map(n=>'<option value="'+n+'" '+(trendDays===n?'selected':'')+'>'+(n?n+' days':'All time')+'</option>').join('')}</select>`
}
function overallBoard(){
 const rows=overallScores(users,db.lifts||[],trendDays?dateAt(1-trendDays):'')
 const percent=n=>(n>0?'+':'')+num(n)+'%'
 return `<div class="overallBoard"><div class="line"><h3>Overall improvement</h3>${periodPicker()}</div>
 <small>Average percentage change across exercises. Tap a member to see the breakdown.</small>
 ${rows.map(({u,rank,score,parts})=>`<details class="overallMember">
 <summary><span class="rankMark${rank===1&&score>0?' rankWinner':''}">${rank?'#'+rank:'—'}</span>
 <div class="rankBody"><b>${esc(u.name)}${u.id===uid?' (You)':''}</b>
 <small>${parts.length?parts.length+' exercise'+(parts.length===1?'':'s'):'No qualifying exercises'}</small></div>
 <strong>${score===null?'Unranked':percent(score)}</strong>${icon('chevron-down')}</summary>
 ${parts.map(p=>`<div class="overallPart"><div class="rankBody"><b>${esc(p.name)}</b><small>${num(p.start)} → ${num(p.end)} ${p.unit}</small></div><b>${percent(roundedScore(p.percent))}</b></div>`).join('')||'<p>Log the same exercise on two different days with a starting value above zero.</p>'}
 </details>`).join('')}
 <small>Each exercise counts once, including declines. We compare the first and latest daily best using kg for lifts, reps for bodyweight exercises and minutes for timed exercises. Each needs two logged days and a positive starting value.</small></div>`
}
function periodChange(points,unit){
 if(!points.length)return '<small>No logs in this period</small>'
 const start=points[0],end=points.at(-1)
 if(points.length===1)return '<small>'+num(start.value)+' '+unit+' · One day logged</small>'
 const diff=Math.round((end.value-start.value)*100)/100
 const signed=n=>(n>0?'+':'')+num(n)
 const percent=start.value===0?'No % from zero':signed(changePercent(points))+'%'
 const label=d=>fmt(d,start.d.slice(0,4)===end.d.slice(0,4)?undefined:{month:'short',day:'numeric',year:'2-digit'})
 return `<div class="changeValues"><b>${num(start.value)} → ${num(end.value)} ${unit}</b>
 <strong class="${diff>0?'gain':diff<0?'loss':''}">${signed(diff)} ${unit} · ${percent}</strong></div>
 <small>${label(start.d)} – ${label(end.d)}</small>`
}
function exerciseLeaderboard(series,unit){
 const title=unit==='kg'?'Heaviest lift':unit==='min'?'Longest time':'Most reps'
 const label=u=>esc(u.name)+(u.id===uid?' (You)':'')
 const place=(rank,winner)=>`<span class="rankMark${winner?' rankWinner':''}" aria-label="${rank?'Rank '+rank:'Unranked'}">${rank?'#'+rank:'—'}</span>`
 const peaks=rankExercise(series,false),changes=rankExercise(series,true)
 const positive=changes[0]?.score>0
 return `<div class="periodChanges"><div class="line"><h3>Leaderboard</h3><small>${trendDays?'Last '+trendDays+' days':'All time'}</small></div>
 <div class="rankBoards"><div class="rankBoard peaks"><h4>${icon('trophy')}${title}</h4>
 ${peaks.map(({u,rank,peak})=>`<div class="rankEntry">${place(rank,rank===1)}
 <div class="rankBody"><b>${label(u)}</b>${peak?'<small>'+fmt(peak.d,{day:'numeric',month:'short',year:'numeric'})+'</small>':''}</div>
 ${peak?'<strong>'+num(peak.value)+' '+unit+'</strong>':'<small>No logs</small>'}</div>`).join('')}</div>
 <div class="rankBoard gains"><h4>${icon('trending-up')}${positive?'Most improved':'Percentage change'}</h4>
 <small>First to latest daily best · ${unit}</small>
 ${changes.map(({u,rank,points})=>`<div class="rankEntry">${place(rank,rank===1&&positive)}
 <div class="rankBody changeRow member${u.id}"><b>${label(u)}</b>${periodChange(points,unit)}</div></div>`).join('')}
 <small>Percentage ranks need two logged days and a starting value above zero. Equal scores share a rank.</small></div></div></div>`
}
function exerciseTrend(lift){
 const timed=lift.unit==='min',metric=timed?'weight':trendMetric
 const cutoff=trendDays?dateAt(1-trendDays):''
 const daily=lift.daily||{}
 const dates=[...new Set(Object.values(daily).flatMap(log=>Object.keys(log)))].filter(d=>d>=cutoff).sort()
 const controls=`<div class="trendControls">${timed?'<b>Longest time (min)</b>':`<select id="trendMetric" aria-label="Daily best by"><option value="weight">Weight (kg)</option><option value="reps" ${metric==='reps'?'selected':''}>Reps</option></select>`}
 ${periodPicker()}</div>`
 if(!dates.length)return controls+'<p>No entries in this period. Try All time.</p>'
 const index=dates.includes(trendDate)?dates.indexOf(trendDate):dates.length-1
 const selected=dates[index],first=Date.parse(dates[0]),span=Date.parse(dates.at(-1))-first
 const x=d=>span?45+282*(Date.parse(d)-first)/span:186
 let peak=0
 const series=users.map(u=>{
  const points=[]
  for(const d of dates){
   const pair=daily[u.id]?.[d]?.[metric]
   if(!pair)continue
   const value=pair[metric==='reps'?1:0]
   peak=Math.max(peak,value)
   points.push({d,value})
  }
  return {u,points,pair:daily[u.id]?.[selected]?.[metric]}
 })
 const scale=10**Math.floor(Math.log10(Math.max(peak,4)/4))
 const step=Math.ceil(peak/(4*scale))*scale||1
 const y=n=>157-140*n/(step*4)
 const grid=Array.from({length:5},(_,i)=>`<path d="M45 ${y(step*i)}H327"/><text x="38" y="${y(step*i)+4}" text-anchor="end">${num(step*i)}</text>`).join('')
 const labels=span?[dates[0],dates.at(-1)]:dates
 const axis=labels.map((d,i)=>`<text x="${x(d)}" y="180" text-anchor="${!span?'middle':i?'end':'start'}">${fmt(d,{day:'numeric',month:'short',year:'2-digit'})}</text>`).join('')
 const lines=[...series].sort((a,b)=>Number(a.u.id===trendFocus)-Number(b.u.id===trendFocus)).map(({u,points})=>
  `<g class="member${u.id}" opacity="${trendFocus&&trendFocus!==u.id?0.22:1}">
   <polyline points="${points.map(p=>x(p.d)+','+y(p.value)).join(' ')}"/>
   ${points.map(p=>`<circle cx="${x(p.d)}" cy="${y(p.value)}" r="${p.d===selected?5:points.length>70?1.5:3.5}"/>`).join('')}
  </g>`).join('')
 const targets=dates.map((d,i)=>{
  const start=i?(x(dates[i-1])+x(d))/2:39,end=i+1<dates.length?(x(dates[i+1])+x(d))/2:340
  return `<rect x="${start}" width="${end-start}" height="190" fill="transparent" data-action="trend:${d}"/>`
 }).join('')
 return `${controls}
 <svg class="trendPlot" viewBox="0 0 340 190" role="img" aria-label="${esc(lift.name)} daily best ${timed?'minutes':metric} by member">
 ${grid}${axis}<path class="cursorLine" d="M${x(selected)} 9V162"/>${lines}${targets}</svg>
 <div class="line trendDate"><button type="button" aria-label="Previous logged day" class="outline" ${index?'':'disabled'} data-action="trend:${dates[index-1]}">${icon('chevron-left')}</button>
 <b aria-live="polite">${fmt(selected,{day:'numeric',month:'long',year:'numeric'})}</b>
 <button type="button" aria-label="Next logged day" class="outline" ${index===dates.length-1?'disabled':''} data-action="trend:${dates[index+1]}">${icon('chevron-right')}</button></div>
 <div class="trendKey">${series.map(({u,pair})=>`<button type="button" class="member${u.id}" data-action="highlight:${u.id}" aria-pressed="${trendFocus===u.id}"><b>${esc(u.name)}${u.id===uid?' (You)':''}</b><small>${pair?num(pair[0])+(timed?' min':' kg × '+pair[1]+' reps'):'No log'}</small></button>`).join('')}</div>
 <small>${span?'Tap a date to compare or a name to highlight.':'One day logged. Lines appear after a second day.'} Each point shows the day’s ${timed?'longest time':metric==='weight'?'heaviest set':'set with the most reps'}.</small>
 ${exerciseLeaderboard(series,timed?'min':metric==='reps'?'reps':'kg')}`
}
function redrawTrend(){
 const lift=db.lifts.find(l=>liftKey(l)===$('#crewLift').value)
 $('#exerciseTrend').innerHTML=exerciseTrend(lift)
 icons()
}
function liftBoard(){
 const lifts=db.lifts||[]
 if(!lifts.length)return '<p>Log an exercise to compare progress with your crew.</p>'
 const lift=lifts.find(l=>liftKey(l)===selectedLift)||lifts[0]
 const timed=lift.unit==='min'
 const ranked=users.map(u=>({u,...lift.results[u.id]})).sort((a,b)=>
  (b.best?.weight??-1)-(a.best?.weight??-1)||(b.best?.reps||0)-(a.best?.reps||0))
 const setCell=s=>s?`<div><b>${num(s.weight)} ${timed?'min':'kg'}</b>${timed?'':'<span>'+s.reps+(s.reps===1?' rep':' reps')+'</span>'}<small>${fmt(s.date,{day:'numeric',month:'short',year:'2-digit'})}</small></div>`:'<div>—</div>'
 return `<label>Exercise<select id="crewLift">${lifts.map(l=>`<option value="${esc(liftKey(l))}" ${l===lift?'selected':''}>${esc(l.name)}${l.unit==='min'?' · min':''}</option>`).join('')}</select></label>
 <div id="exerciseTrend">${exerciseTrend(lift)}</div>
 <div class="liftRow"><small>Member</small><small>Best ever</small><small>Last set</small></div>
 ${ranked.map(({u,best,latest})=>`<div class="liftRow"><div>${avatar(u.id)}<b>${esc(u.name)}${u.id===uid?' (You)':''}</b>${best?'':'<small>No log yet</small>'}</div>${setCell(best)}${setCell(latest)}</div>`).join('')}
 <small>${timed?'Best ever shows the longest logged time.':'Best ever uses the heaviest set. At the same weight, more reps wins.'} Last set is from the most recent workout.</small>`
}
function compareCrew(){
 const header=`<section class="compare"><div class="line"><h2>Crew comparison</h2>${icon('users')}</div>
 <div class="compareTabs">${Object.entries({week:'Weekly',lifts:'By exercise',overall:'Overall'}).map(([tab,label])=>button('compare:'+tab,label,'',comparisonTab===tab?'primary':'outline')).join('')}</div>`
 if(comparisonTab==='overall')return header+overallBoard()+'</section>'
 if(comparisonTab==='lifts')return header+liftBoard()+'</section>'
 const labels={workouts:'Workouts',sets:'Strength sets',minutes:'Timed minutes',days:'Active days'}
 const lastWeek=days.map((_,i)=>dateAt(i-day+(offset-1)*7))
 function score(u,dates){
  return comparison==='days'?dates.filter(d=>u.days.includes(d)).length:u.weeks?.[dates[0]]?.[comparison]||0
 }
 const ranked=users.map(u=>({u,value:score(u,week),last:score(u,lastWeek)})).sort((a,b)=>b.value-a.value)
 const max=ranked[0]?.value||1
 return `${header}
 <small>${fmt(week[0])} – ${fmt(week[6])}</small>
 <small>Change from previous week</small>
 <select id="compareMetric" aria-label="Compare crew by">${Object.entries(labels).map(([key,label])=>'<option value="'+key+'" '+(key===comparison?'selected':'')+'>'+label+'</option>').join('')}</select>
 ${ranked.map(({u,value,last})=>{
  const diff=Math.round((value-last)*100)/100
  return `<div class="crewScore ${u.id===uid?'selfScore':''}">${avatar(u.id)}<div><b>${esc(u.name)}${u.id===uid?' (You)':''}</b><progress max="${max}" value="${value}" aria-label="${esc(u.name)} · ${labels[comparison]}"></progress></div><div><b>${num(value)}</b><small>${diff>0?'+':''}${num(diff)}</small></div></div>`
 }).join('')}
 <small>${comparison==='days'?'Gym check-ins and workout days count once per day.':'Your crew sees weekly totals, daily exercise bests and latest sets.'}</small></section>`
}
function beatsSet(a,b){
 return !b||a.weight>b.weight||(a.weight===b.weight&&a.reps>b.reps)
}
function sessionBests(logs){
 // Logs arrive newest first. Collapse repeated sets only within the same session.
 const lifts=new Map()
 for(const workout of logs){
  const tops=new Map()
  for(const item of workout.items){
   const key=liftKey(item).replace(/\s+/g,' ')
   if(beatsSet(item,tops.get(key)))tops.set(key,item)
  }
  for(const [key,item] of tops){
   if(!lifts.has(key))lifts.set(key,{key,name:item.name,unit:item.unit,sessions:[]})
   const lift=lifts.get(key)
   const set={date:workout.date,weight:item.weight,reps:item.reps}
   lift.sessions.push(set)
   if(beatsSet(set,lift.best))lift.best=set
  }
 }
 return [...lifts.values()]
}
function personalProgress(){
 const lifts=sessionBests(workouts)
 if(!lifts.length)return `<section class="personal"><h2>My progress</h2><p>Log your first workout to see your best set for each exercise. Log it again to compare sessions.</p>${button('workout','Log workout','plus','primary')}</section>`
 const lift=lifts.find(l=>l.key===personalKey)||(exercise?lifts.find(l=>l.name===exercise):lifts[0])
 if(!lift)return `<section class="personal"><h2>${esc(exercise)}</h2><p>No sessions logged for this exercise yet.</p>${button('log:'+esc(exercise),'Log exercise','plus','primary')}</section>`
 const {sessions,best}=lift,[latest,prior]=sessions
 const timed=lift.unit==='min',bodyweight=!timed&&best.weight===0
 const display=s=>timed?num(s.weight)+' min':(s.weight?num(s.weight)+' kg × ':'')+s.reps+(s.reps===1?' rep':' reps')
 const signed=n=>(n>0?'+':'')+num(n)
 let change='First session logged'
 if(prior){
  const load=Math.round((latest.weight-prior.weight)*100)/100,reps=latest.reps-prior.reps
  change=timed?(load?signed(load)+' min':'Same time'):
   [load?signed(load)+' kg':!bodyweight?'Same weight':'',reps?signed(reps)+(Math.abs(reps)===1?' rep':' reps'):'Same reps'].filter(Boolean).join(' · ')
 }
 const record=prior&&sessions.slice(1).every(s=>beatsSet(latest,s))
 const recent=sessions.slice(0,5)
 const value=s=>bodyweight?s.reps:s.weight
 const dateLabel=s=>fmt(s.date,s.date.slice(0,4)===today.slice(0,4)?undefined:{month:'short',day:'numeric',year:'2-digit'})
 return `<section class="personal"><div class="line"><h2>My progress</h2>${record?'<span class="recordTag">'+icon('trophy')+'New best</span>':''}</div>
 <select id="personalExercise" aria-label="My exercise">${lifts.map(l=>`<option value="${esc(l.key)}" ${l===lift?'selected':''}>${esc(l.name)}${l.unit==='min'?' · min':''}</option>`).join('')}</select>
 <div class="topSets">${[[latest,'Latest session'],[best,'Personal best']].map(([s,label])=>`<div><small>${label}</small><strong>${display(s)}</strong><small>${dateLabel(s)}</small></div>`).join('')}</div>
 <div class="sessionDelta"><b>${change}</b>${prior?'<small>vs. '+dateLabel(prior)+' · '+display(prior)+'</small>':''}</div>
 ${loadHint(lift.name,lift.unit)}
 <h3>${timed?'Longest time':bodyweight?'Most reps':'Heaviest set'} per session</h3>
 ${recent.map(s=>`<div class="sessionBar"><small>${dateLabel(s)}</small><progress aria-label="${dateLabel(s)} · ${display(s)}" max="${value(best)}" value="${value(s)}"></progress><b>${display(s)}</b></div>`).join('')}
 ${sessions.length>5?'<small>Showing the last 5 of '+sessions.length+' sessions</small>':''}</section>`
}
function progress(){
 const wsWeek=workouts.filter(w=>week.includes(w.date))
 const ws=workouts.filter(w=>(!diary||w.date===diary)&&(!exercise||w.items.some(i=>i.name===exercise))),items=ws.flatMap(w=>w.items.filter(i=>i.name===exercise))
 return `${weekStrip()}${arcGauge(wsWeek)}
 ${personalProgress()}
 ${compareCrew()}
 <section><div class="line"><h2>Workout history</h2>${button('workout','Log workout','plus','primary')}</div><select id="exercise"><option value="">All exercises</option>${catalog().map(i=>'<option '+(exercise===i.name?'selected':'')+'>'+esc(i.name)+'</option>').join('')}</select>
 <div class="line diary"><input id="diary" type="date" aria-label="Filter history by date" max="${today}" value="${diary}">${button('all','All dates','calendar-days','outline')}</div>
 ${diary?'<p>'+fmt(diary)+' · '+(me.days.includes(diary)?'Checked in':'No check-in')+'</p>':''}
 ${['kg','min'].map(unit=>{const list=items.filter(i=>i.unit===unit);return list.length?'<h3>Best · '+Math.max(...list.map(i=>i.weight))+' '+unit+' · '+list.length+' entries</h3>':''}).join('')}${workoutHistory(ws)}</section>`
}
function replies(post){
 const items=entries.filter(e=>e.kind==='reply'&&e.parent===post).reverse()
 return '<div class="replies">'+items.map(r=>'<div class="reply">'+avatar(r.user)+'<div><b>'+esc(users.find(u=>u.id===r.user)?.name)+'</b><small>'+new Date(r.created).toLocaleString()+'</small><p>'+esc(r.text)+'</p></div>'+(r.user===uid?button('delete:'+r.id,'<span class="sr">Delete reply</span>','trash-2','push'):'')+'</div>').join('')+button('reply:'+post,'Reply'+(items.length?' · '+items.length:''),'reply','outline')+'</div>'
}
function feed(){
 return '<div class="line"><p>Only your four members can see posts.</p>'+button('post','Share progress','camera','primary')+'</div>'+entries.filter(e=>e.kind==='post').map(e=>{
 const url='/api/media/'+e.id
 return `<section class="post" id="post-${e.id}"><div class="person">${avatar(e.user)}<div>${esc(users.find(u=>u.id===e.user)?.name)}<small>${new Date(e.created).toLocaleString()}${challengeTag(e)}</small></div>${e.user===uid?button('delete:'+e.id,'','trash-2','push'):''}</div><p>${esc(e.caption)}</p>${e.mime?.startsWith('video')?'<video controls playsinline preload="metadata" src="'+url+'"></video>':e.mime?'<img loading="lazy" alt="Progress update" src="'+url+'">':''}${replies(e.id)}</section>`
 }).join('')+(!entries.some(e=>e.kind==='post')?'<section>Share the first photo or video with your crew.</section>':'')
}
function modal(title,html,action='',submit='Save'){
 dialog.innerHTML=`<form id="form" data-kind="${action}"><div class="line"><h2>${title}</h2>${button('close','','x')}</div>${html}<div id="error" role="alert"></div>${action?'<button class="primary confirm">'+submit+'</button>':''}</form>`
 icons();if(!dialog.open)dialog.showModal()
}
function options(){return '<datalist id="names">'+catalog().map(i=>'<option value="'+esc(i.name)+'">').join('')+'</datalist>'}
function exerciseFinder(){
 return `<div id="finder"><div class="line"><input id="pick" type="search" aria-label="Find an exercise" aria-controls="matches" aria-expanded="false" autocomplete="off" enterkeyhint="search" placeholder="Find an exercise" maxlength="55">${button('append','Add','plus','outline')}</div>
 <div id="matches" hidden></div></div>`
}
function editDay(){
 modal('Edit '+days[selectedDay],`<label>Session name<input required id="title" maxlength="35" value="${esc(draft.title)}"></label><p>Tap a result to add it, or type a custom exercise and tap Add.</p>
 ${exerciseFinder()}
 <label>Exercises · one per line<textarea rows="6" id="moves" placeholder="Leave empty for a rest day">${esc(draft.names.join('\n'))}</textarea></label>`,'plan','Save split')
 const moves=$('#moves')
 bindFinder(name=>{
  const lines=moves.value.split('\n').filter(line=>line.trim())
  if(lines.length>=40){$('#error').textContent='Use up to 40 exercises per day.';return false}
  moves.value=[moves.value.trim(),name].filter(Boolean).join('\n')
  moves.scrollTop=moves.scrollHeight
 })
}
function bindFinder(add){
 const input=$('#pick'),box=$('#matches'),finder=$('#finder')
 const items=catalog()
 const normalize=s=>s.toLowerCase().replace(/[-\s]+/g,' ').trim()
 const viewport=window.visualViewport
 function keepVisible(){
  if(box.hidden||document.activeElement!==input)return
  const top=viewport?.offsetTop||0
  const bottom=top+(viewport?.height||innerHeight)
  const overflow=box.getBoundingClientRect().bottom-bottom+8
  const space=input.getBoundingClientRect().top-top-8
  if(overflow>0&&space>0)dialog.scrollTop+=Math.min(overflow,space)
 }
 dialog.finderWatch?.abort()
 const watch=dialog.finderWatch=new AbortController()
 viewport?.addEventListener('resize',keepVisible,{signal:watch.signal})
 dialog.addEventListener('close',()=>watch.abort(),{once:true,signal:watch.signal})
 let results=[],selected=-1
 function hide(){
  box.hidden=true
  input.setAttribute('aria-expanded','false')
  selected=-1
 }
 function search(){
  const query=normalize(input.value)
  const terms=query.replace(/\bbiceps\b/g,'bicep').replace(/\btriceps\b/g,'tricep').split(' ')
  results=items.filter(({name,group})=>{
   const text=normalize(name+' '+group+' '+(bodyAliases[group]||''))
   return terms.every(word=>text.includes(word))
  })
  const rank=i=>normalize(i.name)===query?0:normalize(i.group)===query?1:normalize(i.name).startsWith(query)?2:3
  if(query)results.sort((a,b)=>rank(a)-rank(b))
  selected=-1
  box.innerHTML=results.map((item,index)=>'<button type="button" data-choice="'+index+'"><span>'+esc(item.name)+'</span><small>'+esc(item.group)+'</small></button>').join('')||'<p>No matches. Tap Add to use this name.</p>'
  box.hidden=false
  box.scrollTop=0
  input.setAttribute('aria-expanded','true')
  keepVisible()
 }
 function append(name){
  if(!name){input.focus();search();return}
  if(add(name)===false)return
  $('#error').textContent=''
  input.value=''
  hide()
  input.blur()
 }
 input.addEventListener('focus',search)
 input.addEventListener('click',search)
 input.addEventListener('input',search)
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return
  if(e.key==='Escape'&&!box.hidden){e.preventDefault();hide();return}
  if(e.key==='Enter'){
   e.preventDefault()
   if(!input.value.trim()&&selected<0){search();return}
   append(results[selected<0?0:selected]?.name||input.value.trim())
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   if(box.hidden)search()
   if(!results.length)return
   box.children[selected]?.classList.remove('highlight')
   selected=Math.max(0,Math.min(results.length-1,selected+(e.key==='ArrowDown'?1:-1)))
   box.children[selected].classList.add('highlight')
   box.children[selected].scrollIntoView({block:'nearest'})
  }
 })
 box.addEventListener('click',e=>{
  const option=e.target.closest('button[data-choice]')
  if(option)append(results[Number(option.dataset.choice)].name)
 })
 finder.querySelector('[data-action=append]').onclick=()=>{
  const name=input.value.trim()
  append(items.find(item=>normalize(item.name)===normalize(name))?.name||name)
 }
 $('#form').addEventListener('pointerdown',e=>{if(!finder.contains(e.target))hide()})
 $('#form').addEventListener('focusin',e=>{if(!finder.contains(e.target))hide()})
}
function previous(name){
 const date=$('#date').value||today
 const key=name.trim().toLowerCase()
 for(const workout of workouts){
  if(workout.date>date)continue
  // Workouts are newest first, but sets within each workout are in logging order.
  const last=workout.items.findLast(item=>item.name.trim().toLowerCase()===key)
  if(last)return last
 }
}
function newRow(name){
 const last=previous(name),unit=last?.unit||catalog().find(i=>i.name===name)?.unit||'kg'
 return {name,sets:1,reps:unit==='kg'?(last?.reps??''):'',weight:last?.weight??'',unit}
}
function fields(i,r){
 const last=previous(r.name)
 const session=plan[+$('#workoutSplit').value]
 const target=session?.targets?.[session.names.indexOf(r.name)]
 return `<div class="line"><input required maxlength="55" placeholder="Exercise" list="names" aria-label="Exercise" value="${esc(r.name)}" data-field="name">${button('remove:'+i,'','x')}</div>
 ${r.unit==='kg'?loadHint(r.name,r.unit,session,i):target?.seconds?'<small class="goalBadge">Target · '+targetText(target)+'</small>':''}
 <small>${last?'Last time · '+(last.unit==='kg'?last.sets+' × '+last.reps+' reps · '+last.weight+' kg':last.weight+' min'):'No previous entry'}</small>${formLink(r.name)}
 <div class="numbers"><label>Track<select data-field="unit"><option>kg</option><option ${r.unit==='min'?'selected':''}>min</option></select></label>
 ${(r.unit==='kg'?['sets','reps','weight']:['weight']).map(k=>`<label>${k==='weight'?r.unit:k}<input type="number" required data-field="${k}" min="${k==='weight'?(r.unit==='kg'?0:0.01):1}" max="10000" step="${k==='weight'?'0.01':1}" value="${esc(r[k])}" placeholder="${k==='weight'&&r.unit==='kg'?'0':'–'}"></label>`).join('')}</div>
 ${r.unit==='kg'?button('set:'+i,'Add different set','plus','link'):''}`
}
function drawRows(){$('#rows').innerHTML=rows.map((r,i)=>'<div class="entry" data-index="'+i+'">'+fields(i,r)+'</div>').join('');icons()}
function log(names,date=today){
 const dayFor=value=>(new Date(value+'T12:00').getDay()+6)%7
 const drafts=new Map()
 const choices=plan.map((d,i)=>`<option value="${i}">${days[i]} · ${esc(d.title)}</option>`).join('')
 modal('Log workout',`<label>Workout date<input type="date" id="date" required max="${today}" value="${date}"></label>
 <label>My split<select id="workoutSplit">${choices}<option value="-1">Custom workout</option></select></label>
 <p id="workoutHint"></p>${button('findExtra','Add exercise','plus','outline')}<div id="rows"></div>${options()}
 <h3>Add exercise</h3><small>Search or type a name and tap Add. Changes apply only to this workout.</small>
 ${exerciseFinder()}`,'workout','Save workout')
 const picker=$('#workoutSplit'),calendar=$('#date')
 function choose(index){
  picker.value=String(index)
  const source=index===-1?names||[]:plan[index].names
  const key=calendar.value+':'+index
  if(!drafts.has(key))drafts.set(key,source.map(newRow))
  rows=drafts.get(key)
  $('[data-action=findExtra]').hidden=!source.length
  $('#workoutHint').textContent=source.length?'Reps and weight start at your last set. Edit them or remove skipped exercises. Use 0 kg for bodyweight.':index===-1?'Build your own workout below.':'Rest day. Add exercises below or choose another split day.'
  $('#pick').value=''
  $('#error').textContent=''
  drawRows()
 }
 choose(names?-1:dayFor(date))
 picker.onchange=()=>choose(+picker.value)
 calendar.onchange=()=>{
  if(!calendar.validity.valid)return
  if(+picker.value!==-1)choose(dayFor(calendar.value))
  else drawRows()
 }
 bindFinder(name=>{
  if(rows.length>=100){$('#error').textContent='Use up to 100 entries per workout.';return false}
  rows.push(newRow(name))
  drawRows()
  dialog.querySelector('.entry:last-child').scrollIntoView({block:'center'})
 })
}
function showProfiles(){
 const modes=[['system','System','monitor'],['light','Light','sun'],['dark','Dark','moon']]
 modal('Settings','<div class="identity">'+avatar(uid)+'<div><b>'+esc(me.name)+'</b><div class="profileActions">'+button('rename','Edit name','pencil','link')+button('picture','Change picture','camera','link')+'</div></div></div><h3>Appearance</h3><div class="themes">'+modes.map(([value,label,symbol])=>button('theme:'+value,label,symbol)).join('')+'</div>'+button('alerts','Phone notifications','bell','outline settingsAlert')+musicBar()+installHelp())
 selectAppearance(appearance)
}
function sign(id){
 profile=id
 modal('Create your profile',avatar(id)+'<label>Your name<input required name="name" maxlength="22"></label><p>Your crew sees your weekly split, workout totals, daily exercise bests, latest sets, activity dates, streaks and posts.</p>','login','Join RepClub')
}
let deleting,afterLogin=''
async function act(action){
 const [a,...parts]=action.split(':'),arg=parts.join(':'),i=Number(arg)
 if(preview&&['edit','check','workout','log','custom','post','challenge','delete'].includes(a)){
 afterLogin=a==='delete'?'':action;return showProfiles()
 }
 switch(a){
 case 'moveMonth':selectedMonth=i?shiftMonth(monthKey(),i):'';render();window.scrollTo(0,0);break
 case 'newChallenge':editChallenge();break
 case 'editChallenge':editChallenge(i);break
 case 'removeChallenge':deleting=i;modal('Remove challenge?','<p>This frees a spot for another challenge.</p>','delete','Remove');break
 case 'checkChallenge':composePost(i);break
 case 'post':composePost();break
 case 'split':splitOwner=i;render();break
 case 'theme':selectAppearance(arg);break
 case 'reply':{
  const post=entries.find(e=>e.kind==='post'&&e.id===i)
  modal('Reply to '+esc(users.find(u=>u.id===post.user)?.name),'<input type="hidden" name="parent" value="'+i+'"><p>'+esc(post.caption||'Progress update')+'</p><textarea name="text" rows="4" maxlength="600" placeholder="Write a reply…" required></textarea><small>Visible to all four members</small>','reply','Post reply')
  dialog.querySelector('textarea').focus()
  break
 }
 case 'close':dialog.close();break
 case 'go':diary='';exercise='';personalKey='';go(arg);break
 case 'all':diary='';render();break
 case 'profiles':afterLogin='';showProfiles();break
 case 'rename':
  modal('Edit name','<label>Display name<input name="name" maxlength="22" required value="'+esc(me.name)+'"></label><p>Your crew will see this name on your profile, split, posts and messages.</p>','rename','Save name')
  dialog.querySelector('[name=name]').select()
  break
 case 'picture':choosePicture();break
 case 'playlist':editPlaylist();break
 case 'unlink':$('#spotify').value='';break
 case 'chat':openChat(i);break
 case 'alerts':await alerts();break
 case 'enablePush':{
  const enable=dialog.querySelector('[data-action="enablePush"]')
  enable.disabled=true
  $('#error').textContent=''
  try{await enablePush()}finally{enable.disabled=false}
  break
 }
 case 'disablePush':await disablePush();await alerts();break
 case 'testPush':await testPush();break
 case 'older':await updateThread(true);break
 case 'unsend':await unsend(arg);break
 case 'compare':comparisonTab=arg;$('.compare').outerHTML=compareCrew();icons();break
 case 'trend':trendDate=arg;redrawTrend();break
 case 'highlight':trendFocus=trendFocus===i?0:i;redrawTrend();break
 case 'logout':await disablePush();await api('logout',{});dialog.close();location.replace('/');break
 case 'access':await signInWithLink($('#accessKey').value);break
 case 'profile':sign(i);break
 case 'install':if(installer){await installer.prompt();installer=null;dialog.close()}break
 case 'seeWeek':diary='';exercise='';personalKey='';go('Progress',false,offset);break
 case 'day':diary=arg;exercise='';personalKey='';go('Progress',false,offset);$('#diary')?.closest('section').scrollIntoView({block:'start'});break
 case 'prev':case 'next':if(a==='next'&&offset>=0)break;diary='';offset+=a==='prev'?-1:1;dates();render();break
 case 'history':diary='';exercise=arg;personalKey='';go('Progress');break
 case 'edit':
  if(savedGoal()){draftGoal=savedGoal();weekDraft=structuredClone(plan);reviewWeek(i)}
  else{selectedDay=i;draft=structuredClone(plan[i]);editDay()}
  break
 case 'goalSetup':builderSetup();$('#splitBase').value='current';$('#splitBase').dispatchEvent(new Event('change'));break
 case 'workout':{
 const date=page==='Progress'&&diary||today
 log(undefined,date);break
 }
 case 'builder':builderSetup();break
 case 'draftWeek':startWeek();break
 case 'addSplit':startWeek(arg);break
 case 'draftDay':if($('#form').reportValidity())reviewWeek(i,$('#pick').value.trim());break
 case 'dropMove':{
  const session=weekDraft[editIndex]
  session.names.splice(i,1)
  session.targets?.splice(i,1)
  if(!session.names.length)session.title='Rest day'
  reviewWeek(editIndex,$('#pick').value.trim());break
 }
 case 'custom':log([]);break
 case 'log':log([arg]);break
 case 'findExtra':$('#pick').focus();$('#finder').scrollIntoView({block:'center'});break
 case 'useLoad':{
  const [index,weight]=parts.map(Number)
  const entry=$('.entry[data-index="'+index+'"]')
  if(entry&&rows[index]?.unit==='kg'){
   rows[index].weight=weight
   entry.querySelector('[data-field=weight]').value=weight
   entry.querySelector('.loadHint button')?.remove()
  }
  break
 }
 case 'set':rows.splice(i+1,0,{...rows[i],sets:1});drawRows();break
 case 'remove':rows.splice(i,1);drawRows();break
 case 'check':if(active)return toast('Already checked in today');await api('checkin',{date:today});await load();toast('Checked in for today!');break
 case 'delete':deleting=i;modal('Delete '+(page==='Progress'?'entire workout':entries.find(e=>e.id===i)?.kind==='reply'?'reply':'post and replies')+'?','<p>This cannot be undone.</p>','delete','Delete');break
 }
}
function showError(e){if(dialog.open)$('#error').textContent=e.message;else toast(e.message)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)act(b.dataset.action).catch(showError)})
document.addEventListener('input',e=>{
 let el=e.target,k=el.dataset.field
 if(el.id==='search'||el.id==='filter'){$('#results').innerHTML=exerciseList($('#search').value,$('#filter').value);icons()}
 if(k){
  const row=rows[+el.closest('.entry').dataset.index]
  row[k]=el.value
  if(k==='unit'){
   const last=previous(row.name)
   row.weight=last?.unit===row.unit?last.weight:''
   drawRows()
  }
 }
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='portrait')previewPhoto(el).catch(showError)
 if(el.name==='preset'){photoFile=null;$('#portrait').value='';$('#portraitPreview').innerHTML=preset(+el.value)}
 if(el.id==='room')openChat(+el.value)
 if(el.id==='diary'&&el.validity.valid){diary=el.value;render()}
 if(el.id==='exercise'){exercise=el.value;personalKey='';render()}
 if(el.id==='personalExercise'){personalKey=el.value;$('.personal').outerHTML=personalProgress();icons()}
 if(el.id==='compareMetric'){comparison=el.value;el.closest('.compare').outerHTML=compareCrew();icons()}
 if(el.id==='crewLift'){selectedLift=el.value;trendDate='';trendFocus=0;el.closest('.compare').outerHTML=compareCrew();icons()}
 if(el.id==='trendMetric'){trendMetric=el.value;redrawTrend()}
 if(el.id==='trendDays'){
  trendDays=+el.value;trendDate=''
  if(comparisonTab==='overall'){$('.overallBoard').outerHTML=overallBoard();icons()}
  else redrawTrend()
 }
 if(el.dataset.field==='name'){
 let entry=el.closest('.entry'),i=+entry.dataset.index
 rows[i]=newRow(el.value.trim());entry.innerHTML=fields(i,rows[i]);icons()
 }
})
dialog.addEventListener('submit',async e=>{
 e.preventDefault()
 const form=e.target,kind=form.dataset.kind,fd=new FormData(form),save=form.querySelector('.confirm')
 if(!kind||save.disabled)return
 save.disabled=true
 $('#error').textContent=''
 try{
 let body
 if(kind==='challenge'){
  body={id:Number(fd.get('id'))||null,title:fd.get('title').trim(),goal:fd.get('goal').trim(),start:fd.get('start'),offset:new Date().getTimezoneOffset()}
 }
 if(kind==='reply')body={parent:Number(fd.get('parent')),text:fd.get('text')}
 if(kind==='rename')body={name:fd.get('name').trim()}
 if(kind==='chat'){
  const input=$('#message'),to=+$('#room').value
  const sent=input.value
  await api('message',{to,text:sent})
  if(form.isConnected){if(input.value===sent)input.value='';input.focus();await updateThread(false,true)}
  return
 }
 if(kind==='playlist')body={id:playlistId(fd.get('spotify'))}
 if(kind==='avatar'){
  if(photoFile){
   const jpeg=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(Error('Could not read the photo.'))
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(photoFile)
   })
   const upload=await api('avatar-upload',{jpeg})
   body={photo:upload.media}
  }else if(fd.get('preset'))body={avatar:Number(fd.get('preset'))}
  else throw Error('Pick an avatar or upload a photo.')
 }
 if(kind==='login'){body={id:profile,...Object.fromEntries(fd)};exercise='';diary='';offset=0}
 if(kind==='delete')body={id:deleting}
 if(kind==='weekPlan'){
  if($('#pick').value.trim())throw Error('Tap Add to include the exercise or clear the search before saving.')
  const updated=weekDraft.map(d=>({title:d.title.trim()||(d.names.length?'Workout':'Rest day'),names:d.names,targets:d.targets}))
  if(!updated.some(d=>d.names.length))throw Error('Add at least one exercise before saving your week.')
  await api('plan',{plan:updated,goal:draftGoal})
  dialog.close()
  await load()
  go('My split')
  return toast('Your weekly split is saved')
 }
 if(kind==='plan'){
 if($('#pick').value.trim())throw Error('Select a result, tap Add for a custom exercise, or clear your search before saving.')
 let updated=structuredClone(plan),names=$('#moves').value.split('\n').map(n=>n.trim()).filter(Boolean)
 if(names.length>40||names.some(n=>n.length>55))throw Error('Use up to 40 exercises, each up to 55 characters.')
 updated[selectedDay]={title:$('#title').value.trim()||'Rest day',names};body={plan:updated}
 }
 if(kind==='workout'){
 if(!rows.length)throw Error('Add an exercise first.')
 body={date:$('#date').value,items:rows.map(r=>({...r,name:r.name.trim(),sets:r.unit==='min'?1:+r.sets,reps:r.unit==='min'?1:+r.reps,weight:+r.weight}))}
 }
 if(kind==='post'){if(fd.get('file').size>100000000)throw Error('Please select a file under 100 MB.');body=fd}
 await api(kind,body)
 dialog.close()
 if(kind==='challenge')selectedMonth=body.start.slice(0,7)
 await load()
 if(kind==='challenge')return toast(body.id?'Challenge updated':'Challenge created')
 if(kind==='post'&&fd.get('challengeId'))return toast('Check-in shared with your crew')
 if(kind==='reply'){
  $('#post-'+body.parent+' .replies')?.scrollIntoView({block:'nearest'})
  return toast('Reply posted')
 }
 if(kind==='rename'){showProfiles();return}
 toast(({avatar:'Profile picture updated',playlist:body?.id?'Playlist linked':'Playlist removed',login:'Welcome to RepClub!',post:'Shared with your crew',delete:'Deleted',workout:'Workout saved',plan:'Split saved'})[kind])
 if(kind==='login'&&afterLogin){const action=afterLogin;afterLogin='';await act(action)}
 }catch(err){showError(err)}finally{save.disabled=false}
})
async function refresh(){
 if(dialog.open||document.hidden||[...document.querySelectorAll('video')].some(v=>!v.paused))return
 const next=await api('state')
 if(dialog.open||document.hidden)return
 if(dateAt(0)!==today||JSON.stringify(next)!==JSON.stringify(db))await load()
}
document.addEventListener('visibilitychange',()=>refresh().catch(showError))
setInterval(()=>refresh().catch(()=>{}),120000)
async function signInWithLink(link){
 const key=link.trim().match(/(?:^|#join=)([a-f0-9]{64})(?![a-f0-9])/i)?.[1]
 try{
  if(!key)throw Error('Paste your complete personal RepClub link, including the part after #join=.')
  await api('access',{key:key.toLowerCase()})
  await load()
  if(db.locked)throw Error('Open your personal link in Safari or Chrome with cookies enabled.')
 }catch(e){
  if(!$('#accessKey'))await load()
  if($('#accessKey'))$('#error').textContent=e.message
  else toast(e.message)
 }
}
function openInvitation(){
 const invite=location.hash
 if(!invite.startsWith('#join='))return false
 window.history.replaceState(null,'','/')
 signInWithLink(invite).catch(e=>app.textContent=e.message)
 return true
}
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#join='))location.reload()})
document.addEventListener('keydown',e=>{
 if(e.target.id==='accessKey'&&e.key==='Enter')act('access').catch(showError)
})
if(!openInvitation())load().catch(e=>app.textContent=e.message)
