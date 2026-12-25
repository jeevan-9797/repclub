let selectedMonth=''
const crewChallenges=()=>entries.filter(e=>e.kind==='challenge').sort((a,b)=>a.start.localeCompare(b.start)||a.id-b.id)
const running=item=>item.start<=today&&today<=item.end
const monthKey=()=>selectedMonth||today.slice(0,7)
const monthLabel=key=>fmt(key+'-01',{month:'long',year:'numeric'})
const rangeLabel=item=>fmt(item.start)+' – '+fmt(item.end)
function shiftMonth(key,step){
 const d=new Date(key+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+step)
 return d.toISOString().slice(0,7)
}
function checkIns(id){
 return entries.filter(e=>e.kind==='post'&&e.challengeId===id)
}
function checkedToday(item){
 return checkIns(item.id).some(e=>e.user===uid&&e.day===today)
}
function challengeCard(){
 const all=crewChallenges(),live=all.filter(running)
 const current=all.filter(e=>e.start.startsWith(today.slice(0,7)))
 const focus=live.find(c=>!checkedToday(c))||live[0]||current.find(c=>c.start>today)
 const title=focus?esc(focus.title):current.length===2?'See your results':'Create a crew challenge'
 const status=focus?(running(focus)?'Active':'Upcoming')+' · '+rangeLabel(focus):current.length+' of 2 challenges this month'
 return '<section class="challenge line"><div class="tile">'+icon('trophy')+'</div><div><small>'+status+'</small><h2>'+title+'</h2></div>'+button('go:Challenges','Challenges','arrow-right','link')+'</section>'
}
function challengeProgress(item){
 const posts=checkIns(item.id)
 const live=running(item),done=checkedToday(item)
 const state=live?'Active':item.start>today?'Upcoming':'Finished'
 const creator=users.find(u=>u.id===item.user)
 const editable=item.user===uid&&!posts.length&&item.end>=today
 const days=Array.from({length:7},(_,i)=>new Date(Date.parse(item.start)+86400000*i).toISOString().slice(0,10))
 const controls=editable?'<div class="challengeTools">'+button('editChallenge:'+item.id,'Edit','pencil','link')+button('removeChallenge:'+item.id,'Remove','trash-2','link')+'</div>':''
 const progress=users.map(u=>{
  const dates=new Set(posts.filter(p=>p.user===u.id).map(p=>p.day))
  const marks=days.map(d=>'<span title="'+fmt(d)+'" class="'+(dates.has(d)?'complete':d===today?'current':'')+'">'+(dates.has(d)?'✓':Number(d.slice(-2)))+'</span>').join('')
  return '<div class="challengeMember">'+avatar(u.id)+'<div><b>'+esc(u.name)+(uid===u.id?' (You)':'')+'</b><div class="dayMarks">'+marks+'</div></div><strong>'+dates.size+'/7</strong></div>'
 }).join('')
 const action=live?(done?'<div class="doneToday">'+icon('check-check')+'Checked in today</div>':button('checkChallenge:'+item.id,'Check in today','plus','primary confirm')):''
 return '<section class="crewGoal"><div class="line"><small class="phase '+(live?'running':'')+'">'+state+'</small><small>'+rangeLabel(item)+'</small></div><h2>'+esc(item.title)+'</h2><small>Created by '+esc(creator?.name)+'</small><p>'+esc(item.goal)+'</p>'+action+progress+controls+'</section>'
}
function challenge(){
 const key=monthKey(),all=crewChallenges(),now=today.slice(0,7)
 const scheduled=all.filter(c=>c.start.startsWith(key))
 const ongoing=key===now?all.filter(c=>running(c)&&!c.start.startsWith(key)):[]
 const slots=key<now?0:2-scheduled.length
 const header='<div class="line challengeCalendar">'+button('moveMonth:-1','<span class="sr">Previous month</span>','chevron-left','outline')+'<h2>'+monthLabel(key)+'</h2>'+button('moveMonth:1','<span class="sr">Next month</span>','chevron-right','outline')+'</div>'
 const summary='<div class="line monthInfo"><strong>'+scheduled.length+' of 2 challenges</strong>'+(key===now?'':button('moveMonth:0','This month','calendar-days','link'))+'</div>'
 const intro='<p>Anyone in your crew can create a seven-day challenge. Share one check-in per day in the crew feed. Each challenge counts toward the month it starts.</p>'
 const empty=slots?'<section class="goalInvite"><div class="tile">'+icon('trophy')+'</div><h2>'+(slots===2?'Set a goal for your crew':'One spot left')+'</h2><p>Choose a daily goal and a start date for all four members.</p>'+button('newChallenge','Create challenge','plus','primary')+'</section>':''
 return header+summary+intro+(ongoing.length?'<h3>Still active from last month</h3><div class="goals">'+ongoing.map(challengeProgress).join('')+'</div><h3>Starting this month</h3>':'')+'<div class="goals">'+scheduled.map(challengeProgress).join('')+empty+'</div>'+(!scheduled.length&&!slots?'<section>No challenges started this month.</section>':'')
}
function editChallenge(id){
 const item=crewChallenges().find(c=>c.id===id)
 const key=monthKey()
 const start=item&&item.start>=today?item.start:key+'-01'>today?key+'-01':today
 modal(item?'Edit challenge':'Create challenge',
  '<input type="hidden" name="id" value="'+(item?.id||'')+'">'+
  '<label>Challenge name<input name="title" autocomplete="off" required maxlength="55" value="'+esc(item?.title)+'"></label>'+
  '<label>Daily goal<textarea name="goal" rows="3" required maxlength="300" placeholder="What will each person do every day?">'+esc(item?.goal)+'</textarea></label>'+
  '<label>Start date<input name="start" type="date" required min="'+today+'" value="'+start+'"></label>'+
  '<p id="challengeDates"></p><small>Only you can edit or remove this challenge, until the first check-in.</small>',
  'challenge',item?'Save changes':'Create challenge')
 const input=dialog.querySelector('[name=start]')
 function updateDates(){
  $('#challengeDates').textContent=input.value&&input.validity.valid?'7 days · '+fmt(input.value)+' – '+fmt(new Date(Date.parse(input.value)+6*86400000).toISOString().slice(0,10)):'Choose today or a future date.'
 }
 input.addEventListener('input',updateDates)
 updateDates()
}
function composePost(id){
 const available=crewChallenges().filter(c=>running(c)&&!checkedToday(c))
 const item=available.find(c=>c.id===id)
 if(id&&!item){toast('This check-in is unavailable. Refresh the challenge.');return}
 const goal=item?'<input type="hidden" name="challengeId" value="'+item.id+'"><h3>'+esc(item.title)+'</h3><p>'+esc(item.goal)+'</p><small>This check-in will appear in the crew feed. A caption and media are optional.</small>':
  available.length?'<label>Count toward a challenge<select name="challengeId"><option value="">No challenge</option>'+available.map(c=>'<option value="'+c.id+'">'+esc(c.title)+'</option>').join('')+'</select></label>':''
 modal(item?'Daily check-in':'Share with your crew',goal+'<label>Photo or video · up to 100 MB<input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"></label><textarea name="caption" maxlength="600" rows="4" placeholder="How did today go?"></textarea>','post',item?'Share check-in':'Share progress')
}
function challengeTag(post){
 const item=post.challengeId&&entries.find(e=>e.kind==='challenge'&&e.id===post.challengeId)
 return item?' · '+esc(item.title):post.challenge?' · Monthly challenge':''
}
