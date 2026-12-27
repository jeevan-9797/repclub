const iosDevice=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone
const supportsPush='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
let registration,applicationKey,activeAlertUser
async function pushManager(){
 if(!registration){
  await navigator.serviceWorker.register('/sw.js',{scope:'/'})
  registration=await navigator.serviceWorker.ready
 }
 return registration.pushManager
}
function markAlerts(enabled){
 try{
  if(enabled)localStorage.setItem('pushOwner',String(uid))
  else localStorage.removeItem('pushOwner')
 }catch{}
 $('.bellButton')?.classList.toggle('enabled',enabled)
}
async function alerts(){
 const title='Phone notifications'
 if(iosDevice&&!installed){
  modal(title,'<p>On your iPhone or iPad, open RepClub in Safari. Tap Share, then Add to Home Screen. Launch the installed app and tap the bell again.</p><small>Requires iOS or iPadOS 16.4 or later.</small>')
  return
 }
 if(!supportsPush){
  modal(title,'<p>This browser does not support push notifications. Try Chrome on Android or the Home Screen app on iPhone.</p>')
  return
 }
 modal(title,'<p id="checkingPush">Checking this device…</p>')
 const current=$('#checkingPush')
 const manager=await pushManager()
 const sub=await manager.getSubscription()
 const status=await api('push-key',{endpoint:sub?.endpoint}).catch(()=>null)
 if(!dialog.open||!current.isConnected)return
 if(typeof status?.key!=='string'||!status.key){
  modal(title,'<div class="alertState">'+icon('bell-off')+'Notifications unavailable</div><p>RepClub couldn’t load notification settings. Check your connection and try again.</p>'+button('alerts','Try again','refresh-cw','outline'))
  return
 }
 applicationKey=Uint8Array.from(atob(status.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const enabled=status.active&&Notification.permission==='granted'
 markAlerts(enabled)
 const details='<p>Get alerts for messages, progress posts and new challenges, including ones you create. Message text and photos stay private.</p><p>Between 6:30 and 7:30 PM IST, get one reminder if you still have a challenge check-in left today.</p>'
 const actions=enabled?button('testPush','Send me a test alert','send','primary')+button('disablePush','Turn off on this device','bell-off','outline'):
 Notification.permission==='denied'?'<p>Notifications are blocked. Allow notifications for RepClub in your device or browser settings, then reopen this panel.</p>':
 button('enablePush','Enable notifications','bell','primary')
 modal(title,'<div class="alertState">'+icon(enabled?'bell-ring':'bell-off')+(enabled?'On for this device':'Off for this device')+'</div>'+details+actions+'<small id="alertNote" role="status"></small>')
}
async function enablePush(){
 const permission=await Notification.requestPermission()
 if(permission!=='granted')return alerts()
 const manager=await pushManager()
 let sub=await manager.getSubscription()
 if(sub?.options?.applicationServerKey&&String(new Uint8Array(sub.options.applicationServerKey))!==String(applicationKey)){
  await sub.unsubscribe()
  sub=null
 }
 sub??=await manager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey})
 await api('subscription',{subscription:sub.toJSON()})
 markAlerts(true)
 if(dialog.open)await alerts()
}
async function disablePush(){
 if(!supportsPush)return
 const reg=await navigator.serviceWorker.getRegistration('/')
 const sub=await reg?.pushManager.getSubscription()
 if(sub){
  await api('subscription',{endpoint:sub.endpoint})
  await sub.unsubscribe()
 }
 markAlerts(false)
}
async function testPush(){
 const manager=await pushManager(),sub=await manager.getSubscription()
 if(!sub)return alerts()
 const note=$('#alertNote')
 note.textContent='Sending…'
 await api('test-alert',{endpoint:sub.endpoint})
 note.textContent='Test sent. Check this device’s notifications.'
}
let pendingNotice=location.hash.startsWith('#notice=')?location.hash:''
if(pendingNotice)window.history.replaceState(null,'','/')
function openNotice(){
 if(!uid||!pendingNotice)return
 const match=pendingNotice.match(/^#notice=([1-4])-(feed|alerts|chat-([0-4])|challenges(?:-(\d{4}-\d{2}))?)$/)
 pendingNotice=''
 if(!match||Number(match[1])!==uid)return toast('Open the profile that received this notification.')
 if(dialog.open&&!$('#thread'))return toast('Finish your current edit before opening this notification.')
 if(match[2].startsWith('challenges')){
  if(dialog.open)dialog.close()
  go('Challenges')
  if(match[4]){selectedMonth=match[4];render()}
 }else if(match[2]==='feed'){
  if(dialog.open)dialog.close()
  go('Crew feed')
  refresh().catch(showError)
 }else if(match[2]==='alerts')alerts().catch(showError)
 else openChat(Number(match[3]))
}
function syncAlerts(){
 if(!uid)return
 try{
  const owner=localStorage.getItem('pushOwner')
  if(owner&&owner!==String(uid)){
   markAlerts(false)
   if(supportsPush)navigator.serviceWorker.getRegistration('/').then(r=>r?.pushManager.getSubscription()).then(s=>s?.unsubscribe()).catch(()=>{})
  }else if(owner&&supportsPush&&Notification.permission==='granted'){
   $('.bellButton')?.classList.add('enabled')
   if(activeAlertUser!==uid){
    activeAlertUser=uid
    pushManager().then(m=>m.getSubscription()).then(async sub=>{
     if(!sub){markAlerts(false);return}
     const status=await api('push-key',{endpoint:sub.endpoint})
     if(status?.key&&!status.active)await api('subscription',{subscription:sub.toJSON()})
    }).catch(()=>{})
   }
  }
 }catch{}
 openNotice()
}
navigator.serviceWorker?.addEventListener('message',event=>{
 if(event.data?.notice){pendingNotice=event.data.notice;openNotice()}
 if(event.data?.kind==='feed'&&page==='Crew feed')refresh().catch(showError)
 if(['challenge','reminder'].includes(event.data?.kind)&&['Dashboard','Challenges'].includes(page))refresh().catch(showError)
 if(['direct','group'].includes(event.data?.kind)){
  if(dialog.open&&$('#thread'))updateThread().catch(showError)
  else if(!dialog.open)refresh().catch(showError)
 }
})
window.addEventListener('club-ready',syncAlerts)
syncAlerts()
