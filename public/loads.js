const movementKey=name=>name.trim().toLowerCase().replace(/\s+/g,' ')

// Workouts are newest first. Repeated rows may represent different sets in one session.
function loadAdvice(logs,name,asOf,target,logging=false){
 const key=movementKey(name)
 if(!key||target?.seconds)return null
 if(/\b(assisted|assistance|counterweight)\b/.test(key))return {title:'Check the assistance setting',reason:'More assistance can make a rep easier. Use the same machine and compare controlled reps.'}
 const recent=[]
 for(const w of logs){
  if(w.date>asOf)continue
  const items=w.items.filter(item=>item.unit==='kg'&&movementKey(item.name)===key)
  if(!items.length)continue
  recent.push({date:w.date,items})
  if(recent.length===2)break
 }
 if(!recent.length)return {title:'Find your starting weight',reason:'Start light. Pick a load you can control through the planned reps with a couple left in reserve.'}
 const [last,prior]=recent
 const weight=last.items.at(-1).weight
 if(last.items.some(item=>item.weight!==weight))return {title:'Mixed weights last time',reason:'Use your controlled working sets as a guide. A warm-up or single heavy set can distort the comparison.'}
 if(!weight)return {title:'Bodyweight',reason:'Keep 0 kg for unweighted reps. Focus on controlled reps before adding load.'}
 const gap=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
 if(gap(asOf,last.date)>28)return {title:'Ease back in',reason:'Your last log was over four weeks ago. Recheck with a lighter load before returning to '+num(weight)+' kg.'}
 const hold=reason=>({weight,title:'Repeat '+num(weight)+' kg',reason})
 if(!target?.reps)return hold('Set a goal in My split for a progression target.')
 const {sets,reps}=target
 const ready=s=>s.items.every(item=>item.weight===weight&&item.reps>=reps)&&
  s.items.reduce((sum,item)=>sum+item.sets,0)>=sets&&s.items.at(-1).reps>=reps+2
 if(last.items.some(item=>item.reps<reps)){
  const lighter=Math.floor(weight*0.95*2)/2
  if(lighter<=0||lighter<weight*0.85)return {title:'Try a lighter load',reason:'Some sets fell short of your rep target. Choose a manageable weight for the new target.'}
  return {weight:lighter,title:'Try '+num(lighter)+' kg',reason:'Some sets fell short of '+reps+' reps. Try a lighter available weight for the full target.'}
 }
 if(logging&&last.date===asOf)return hold('You already logged this lift today. Reassess at your next session.')
 const qualifies=ready(last)
 if(!qualifies)return hold('Complete '+sets+' × '+reps+' with control. When comfortable, reach '+(reps+2)+' on the final set on two training days before increasing.')
 if(!prior||prior.date===last.date||gap(last.date,prior.date)>28||!ready(prior))return hold('One qualifying day. Repeat all '+sets+' sets with at least '+reps+' reps and finish with '+(reps+2)+' controlled reps on another day.')
 // Round to a small usable step. Never round a light lift into a large jump.
 const step=weight>=50?2.5:weight>=20?1:0.5
 if(step>weight*0.05||weight+step>10000)return hold('Target exceeded twice. Only increase if a smaller step of up to '+num(weight*0.05)+' kg is available.')
 const next=Math.round((weight+step)*100)/100
 return {weight:next,title:'Try '+num(next)+' kg',reason:'You hit the target and finished with at least '+(reps+2)+' reps twice at '+num(weight)+' kg. Add '+num(step)+' kg only if both felt controlled. If unavailable, repeat.'}
}

function loadHint(name,unit,session,index){
 if(unit!=='kg'||!name.trim())return ''
 const logging=index!==undefined
 const asOf=logging?$('#date').value||today:today
 const goal=savedGoal()
 const key=movementKey(name)
 const findTarget=d=>d?.targets?.[d.names.findIndex(n=>movementKey(n)===key)]
 const weekday=(new Date(asOf+'T12:00').getDay()+6)%7
 let target=findTarget(session)
 if(!target&&(!session||!logging)){
  for(let i=0;i<7&&!target;i++)target=findTarget(plan[(weekday+i)%7])
 }
 if(!target&&goal)target=suggestedTarget(name,goal)
 const hint=loadAdvice(workouts,name,asOf,target,logging)
 if(!hint)return ''
 const apply=logging&&hint.weight!=null&&Number(rows[index].weight)!==hint.weight?
  button('useLoad:'+index+':'+hint.weight,'Use','','outline'):''
 const context=target&&goal?goalNames[goal]+' · '+targetText(target):'Next session'
 return `<div class="loadHint"><div class="line"><div><small>${context}</small><b>${hint.title}</b></div>${apply}</div><small>${hint.reason}</small></div>`
}
