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
let today,day,month,week,db,preview,uid,users,entries,workouts,plan,me,active,page='Dashboard',offset=0,metric='Volume',exercise='',selectedDay,draft,rows,profile,toastTimer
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
function brand(){return '<div class="brand"><img src="/mark.svg">RepClub</div>'}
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
function go(name,fromBack=false){
 if(!fromBack){
  if(name==='Dashboard'&&window.history.state?.section){window.history.back();return}
  if(name!=='Dashboard'){
   const method=window.history.state?.section?'replaceState':'pushState'
   window.history[method]({section:name},'','/')
  }
 }
 selectedMonth='';page=name;offset=0;splitOwner=0;dates();render();window.scrollTo(0,0)
 if(name==='Challenges')refresh().catch(showError)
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
 <main>${`<header>${greeting}<div class="date">${icon('calendar-days')}${fmt(today,{weekday:'long',month:'long',day:'numeric'})}</div>${button('alerts','<span class="sr">Notifications</span>','bell','bellButton')}${button('chat:0','Chat','messages-square','chatOpen')}${button('profiles','<span class="sr">Settings</span>','settings','mobile gear')}</header>`}
 ${preview?'<div class="preview">'+button('profiles','Preview · Set up crew','user-plus')+'</div>':''}
 ${views[page]()}</main>`
 icons();landscape();if(typeof updateBadge==="function")updateBadge()
 window.dispatchEvent(new Event('club-ready'))
}
function weekStrip(){
 const label=fmt(week[0],{month:'long',year:'numeric'}).replace(' ',' (')+')'
 const pills=week.map((d,i)=>{
  const isNow=d===today
  const hasLog=me.days.includes(d)||workouts.some(w=>w.date===d)
  const dayNum=String(Number(d.slice(-2))).padStart(2,'0')
  return `<button type="button" class="dayPill ${isNow?'today':''} ${hasLog?'active':''}" data-action="go:Progress" aria-label="${days[i]} ${fmt(d)}"><span>${days[i].slice(0,3)}</span><b>${dayNum}</b></button>`
 }).join('')
 return `<div class="weekWrap"><div class="weekHead">${button('prev','<span class="sr">Previous week</span>','chevron-left','weekNav')}<strong>${label}</strong>${button('next','<span class="sr">Next week</span>','chevron-right','weekNav')}</div><div class="weekStrip">${pills}</div></div>`
}
function ringSvg(pcts){
 const specs=[[72,11,'#ff3b6b',pcts[0]],[54,11,'#22d3ee',pcts[1]],[36,11,'#facc15',pcts[2]]]
 const rings=specs.map(([r,sw,color,p])=>{
  const c=2*Math.PI*r,clamped=Math.max(0.06,Math.min(1,p||0))
  return `<circle cx="88" cy="88" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="${sw}"/><circle cx="88" cy="88" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(clamped*c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 88 88)"/>`
 }).join('')
 return `<svg class="concentric" viewBox="0 0 176 176" aria-hidden="true">${rings}</svg>`
}
function progressCard(ws,s){
 const vol=ws.reduce((v,w)=>v+volume(w),0)
 const checkGoal=7,workGoal=5,volGoal=10000
 const checks=week.filter(d=>me.days.includes(d)).length
 const rowsData=[
  {label:'Check-ins',val:`${checks} / ${checkGoal}`,pct:checks/checkGoal,color:'#ff3b6b',i:'footprints'},
  {label:'Workouts',val:`${ws.length} / ${workGoal}`,pct:ws.length/workGoal,color:'#22d3ee',i:'dumbbell'},
  {label:'Volume',val:`${num(vol)} kg`,pct:vol/volGoal,color:'#facc15',i:'flame'}
 ]
 return `<section class="dailyCard"><div class="line dailyHead"><div class="dailyTitle"><div class="tile orange">${icon('bar-chart-3')}</div><div><h2>Daily Progress</h2><small>Your Overall Activity</small></div></div>${button('go:Progress','View All','','link accentLink')}</div>
 <div class="dailyBody">${ringSvg([checks/checkGoal,ws.length/workGoal,vol/volGoal])}<div class="ringStats">${rowsData.map(r=>`<div class="ringStat"><small><span style="color:${r.color}">${icon(r.i)}</span>${r.label}</small><b>${r.val}</b><div class="miniBar"><i style="width:${Math.min(100,Math.max(6,Math.round((r.pct||0)*100)))}%;background:${r.color}"></i></div></div>`).join('')}</div></div></section>`
}
function arcGauge(ws){
 const total=metric==='Volume'?ws.reduce((v,w)=>v+volume(w),0):ws.length
 const goal=metric==='Volume'?10000:5
 const pct=Math.max(0,Math.min(1,total/goal))
 const rows=[{r:118,n:37},{r:104,n:33},{r:90,n:29},{r:76,n:25}]
 let dots=''
 for(const {r,n} of rows){
  for(let k=0;k<n;k++){
   const t=k/(n-1),ang=Math.PI*(1-t)
   const x=(145+r*Math.cos(ang)).toFixed(1),y=(142-r*Math.sin(ang)).toFixed(1)
   const on=t<=pct
   dots+=`<circle cx="${x}" cy="${y}" r="${on?4.1:3.6}" fill="${on?'#ff6a13':'rgba(255,255,255,0.14)'}"/>`
  }
 }
 const sets=ws.reduce((v,w)=>v+w.items.reduce((a,i)=>a+(i.sets||0),0),0)
 const best=ws.flatMap(w=>w.items).filter(i=>i.unit==='kg').reduce((m,i)=>Math.max(m,i.weight),0)
 const checks=week.filter(d=>me.days.includes(d)).length
 return `<section class="gaugeCard"><div class="line"><div class="dailyTitle"><div class="tile orange">${icon('zap')}</div><div><h2>${metric==='Volume'?'Volume':'Workouts'}</h2><small>Weekly progress</small></div></div><div class="dailyGoal"><small>Weekly goal</small><strong>${num(goal)}${metric==='Volume'?' kg':''}</strong></div></div>
 <div class="arcWrap"><svg viewBox="0 0 290 160" class="arcSvg" aria-hidden="true">${dots}</svg><div class="arcCenter"><strong>${num(total)}</strong><small>${metric==='Volume'?'kg lifted':'sessions'}</small></div></div>
 <div class="arcFoot"><div><b>${sets}</b><span>Sets</span></div><div><b>${best} kg</b><span>Top lift</span></div><div><b>${checks}/7</b><span>Check-ins</span></div></div></section>`
}
function volume(w){return w.items.reduce((v,i)=>v+(i.unit==='kg'?i.weight*i.reps*i.sets:0),0)}
function stat(i,c,label,value,unit,foot){return `<section class="stat"><div class="tile ${c}">${icon(i)}</div><div><small>${label}</small><strong>${value} <em>${unit}</em></strong><small>${foot}</small></div></section>`}
function dashboard(){
 let d=plan[day],ws=workouts.filter(w=>week.includes(w.date)),s=streak(me)
 return `${weekStrip()}
 ${progressCard(ws,s)}
 <div class="sectionHead"><h2>Today’s Workout</h2>${button('go:My split','See All','','link accentLink')}</div>
 <div class="hero"><canvas width="2200" height="520"></canvas><div class="copy"><div class="eyebrow"><b></b> TODAY’S WORKOUT</div>
 <h2>${esc(d.title||'Rest day')}</h2><p>${d.names.length?d.names.length+' exercises':'Recovery'} <span>•</span> ${days[day]} ${button('go:My split','View split','arrow-up-right','link')}</p>
 <div class="actions">${button('workout','Log workout','plus','primary')}${button('check',active?'Checked in':'Gym check-in',active?'check-check':'map-pin','glass')}</div></div></div>
 <div class="sectionHead"><h2>Quick Stats</h2>${button('go:Progress','See All','','link accentLink')}</div>
 <div class="stats">${stat('flame','orange','Current streak',s,s===1?'day':'days',active?'Active today':'Check in today')}${stat('dumbbell','violet','Workouts',ws.length,'','This week')}${stat('weight','blue','Total volume',num(ws.reduce((v,w)=>v+volume(w),0)),'kg','This week')}</div>
 ${musicBar()}
 <div class="grid"><section><div class="line"><h2>Weekly activity</h2>${button('go:Progress','Progress','arrow-up-right','link')}</div>${chart()}</section>
 <section><div class="line"><h2>My crew</h2>${button('go:Crew feed','Feed','arrow-up-right','link')}</div>${crew()}</section></div>
 ${challengeCard()}`
}
function crew(){return [1,2,3,4].map(id=>{let u=users.find(u=>u.id===id);return `<div class="person">${avatar(id)}<div>${esc(u?.name||'Open spot')} ${id===uid?'<small>(You)</small>':''}<small class="status ${u?.days.includes(today)?'yes':''}">${!u?'Available at sign-in':u.days.includes(today)?'Checked in':'Not checked in'}</small></div>${u?'<b>'+icon('flame')+streak(u)+'</b>':''}</div>`}).join('')}
function chart(){
 const data=week.map(d=>workouts.filter(w=>w.date===d).reduce((v,w)=>v+(metric==='Volume'?volume(w):1),0))
 const max=Math.max(...data,4),step=Math.pow(10,Math.floor(Math.log10(max/4))),cap=Math.ceil(max/(4*step))*4*step
 return `<div class="line sub"><small>${metric==='Volume'?'Volume (kg)':'Workouts'}</small><small>${fmt(week[0])} – ${fmt(week[6])}</small></div>
 <div class="chart">${[0,1,2,3,4].map(i=>'<div class="rule" style="bottom:'+i*25+'%"><small>'+num(cap*i/4)+'</small></div>').join('')}${data.map((n,i)=>`<div class="bar"><div style="height:${100*n/cap}%" tabindex="0" aria-label="${days[i]} ${num(n)}" data-value="${num(n)}"></div><small class="${week[i]===today?'now':''}">${days[i].slice(0,3)}</small></div>`).join('')}</div>`
}
function split(){
 const owner=users.find(u=>u.id===splitOwner)||me
 const mine=owner.id===uid,saved=db.splits?.[owner.id],weekPlan=mine?plan:saved||starter
 return '<div class="splitMembers">'+[me,...users.filter(u=>u.id!==uid)].map(u=>button('split:'+u.id,avatar(u.id)+'<span>'+esc(u.id===uid?'You':u.name)+'</span>','',owner.id===u.id?'chosen':'')).join('')+'</div>'+
 '<div class="line"><p>'+(mine?'Your crew can see this plan. Only you can edit it.':esc(owner.name)+' · '+(saved?'Weekly split':'Starter split')+' · View only')+'</p>'+(mine?button('workout','Log workout','plus','primary'):'')+'</div>'+
 weekPlan.map((d,i)=>`<section class="line"><div><small>${days[i]}${day===i?' · Today':''}</small><h2>${esc(d.title)}</h2><p>${d.names.map(esc).join(' · ')||'No exercises planned'}</p></div>${mine?button('edit:'+i,'Edit','pencil','outline'):''}</section>`).join('')
}
function catalog(){return [...library,...Array.from(new Set([...workouts.flatMap(w=>w.items.map(i=>i.name)),...plan.flatMap(d=>d.names)])).filter(n=>!library.some(i=>i.name===n)).map(name=>({name,group:'Custom',unit:workouts.flatMap(w=>w.items).find(i=>i.name===name)?.unit||'kg'}))]}
function exercises(){return `<div class="line"><input id="search" placeholder="Search exercises…" aria-label="Search exercises"><select id="filter" aria-label="Muscle group"><option>All groups</option>${Object.keys(groups).concat('Custom').map(g=>'<option>'+g+'</option>').join('')}</select>${button('custom','Custom','plus','primary')}</div><section id="results">${results()}</section>`}
function results(q='',group='All groups'){return catalog().filter(i=>(group==='All groups'||group===i.group)&&i.name.toLowerCase().includes(q.toLowerCase())).map(i=>`<div class="person"><div><b>${esc(i.name)}</b><small>${i.group}</small></div>${button('history:'+esc(i.name),'','chart-spline','push')}${button('log:'+esc(i.name),'Log','plus','outline')}</div>`).join('')||'No matches. Add a custom exercise.'}
function workoutHistory(ws){return ws.map(w=>`<div class="record"><div class="line"><b>${fmt(w.date,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</b>${button('delete:'+w.id,'','trash-2')}</div>${w.items.filter(i=>!exercise||i.name===exercise).map(i=>'<p>'+esc(i.name)+' · '+(i.unit==='kg'?i.sets+' × '+i.reps+' reps · '+i.weight+' kg':i.weight+' min')+'</p>').join('')}</div>`).join('')||'<p>No sessions logged yet.</p>'}
let diary=''
function progress(){
 const wsWeek=workouts.filter(w=>week.includes(w.date))
 const ws=workouts.filter(w=>(!diary||w.date===diary)&&(!exercise||w.items.some(i=>i.name===exercise))),items=ws.flatMap(w=>w.items.filter(i=>i.name===exercise))
 return `${weekStrip()}${arcGauge(wsWeek)}
 <section><div class="line">${button('prev','','chevron-left','outline')}<select id="metric"><option>Volume</option><option ${metric==='Workouts'?'selected':''}>Workouts</option></select>${offset?button('next','','chevron-right','outline'):'<span></span>'}</div>${chart()}</section>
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
 viewport?.addEventListener('resize',keepVisible)
 dialog.addEventListener('close',()=>viewport?.removeEventListener('resize',keepVisible),{once:true})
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
   const text=normalize(name+' '+group)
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
function previous(name){return workouts.flatMap(w=>w.items).find(i=>i.name===name)}
function newRow(name){
 const last=previous(name),unit=last?.unit||catalog().find(i=>i.name===name)?.unit||'kg'
 return {name,sets:1,reps:'',weight:'',unit}
}
function fields(i,r){
 const last=previous(r.name)
 return `<div class="line"><input required maxlength="55" placeholder="Exercise" list="names" aria-label="Exercise" value="${esc(r.name)}" data-field="name">${button('remove:'+i,'','x')}</div>
 <small>${last?'Last time · '+(last.unit==='kg'?last.sets+' × '+last.reps+' reps · '+last.weight+' kg':last.weight+' min'):'No previous entry'}</small>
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
  $('#workoutHint').textContent=source.length?'Use 0 kg for bodyweight. Remove any skipped exercises.':index===-1?'Build your own workout below.':'Rest day. Add exercises below or choose another split day.'
  $('#pick').value=''
  $('#error').textContent=''
  drawRows()
 }
 choose(names?-1:dayFor(date))
 picker.onchange=()=>choose(+picker.value)
 calendar.onchange=()=>{
  if(calendar.validity.valid&&+picker.value!==-1)choose(dayFor(calendar.value))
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
 modal('Create your profile',avatar(id)+'<label>Your name<input required name="name" maxlength="22"></label><p>You’ll get an editable weekly split. Your crew sees your weekly split, activity dates, streaks and posts. Your workout logs and weights stay private.</p>','login','Join RepClub')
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
 case 'go':diary='';exercise='';metric='Volume';go(arg);break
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
 case 'logout':await disablePush();await api('logout',{});dialog.close();location.replace('/');break
 case 'access':await signInWithLink($('#accessKey').value);break
 case 'profile':sign(i);break
 case 'install':if(installer){await installer.prompt();installer=null;dialog.close()}break
 case 'prev':case 'next':offset+=a==='prev'?-1:1;dates();render();break
 case 'history':diary='';exercise=arg;go('Progress');break
 case 'edit':selectedDay=i;draft=structuredClone(plan[i]);editDay();break
 case 'workout':{
 const date=page==='Progress'&&diary||today
 log(undefined,date);break
 }
 case 'custom':log([]);break
 case 'log':log([arg]);break
 case 'findExtra':$('#pick').focus();$('#finder').scrollIntoView({block:'center'});break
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
 if(el.id==='search'||el.id==='filter'){$('#results').innerHTML=results($('#search').value,$('#filter').value);icons()}
 if(k){let i=+el.closest('.entry').dataset.index;rows[i][k]=el.value;if(k==='unit')drawRows()}
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='portrait')previewPhoto(el).catch(showError)
 if(el.name==='preset'){photoFile=null;$('#portrait').value='';$('#portraitPreview').innerHTML=preset(+el.value)}
 if(el.id==='room')openChat(+el.value)
 if(el.id==='diary'&&el.validity.valid){diary=el.value;render()}
 if(el.id==='exercise'){exercise=el.value;render()}
 if(el.id==='metric'){metric=el.value;render()}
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
