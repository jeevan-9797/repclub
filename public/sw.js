// No fetch handler: private app and API responses never enter a worker cache.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))

self.addEventListener('push',event=>{
 const data=event.data?.json()||{}
 const labels={
  direct:'You have a new direct message.',
  group:'There’s a new message in crew chat.',
  feed:'A crew member shared a progress update.',
  challenge:'Your crew has a new seven-day challenge. Tap to see the goal.',
  reminder:'You still have a challenge check-in left today. Tap to check in.',
  test:'Notifications are working on this device.'
 }
 event.waitUntil(Promise.all([self.registration.showNotification('RepClub',{
  body:labels[data.kind]||'New activity in your crew.',
  icon:'/repclub-192.png',
  tag:'repclub-'+data.recipient+'-'+data.kind+'-'+data.room,
  renotify:true,
  data
 }),self.clients.matchAll({type:'window'}).then(windows=>{
  for(const client of windows)client.postMessage({kind:data.kind})
 })]))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 const {kind,room,recipient,month}=event.notification.data||{}
 const target=kind==='challenge'?'challenges-'+month:kind==='reminder'?'challenges':
  kind==='feed'?'feed':kind==='test'?'alerts':'chat-'+Number(room||0)
 const hash='#notice='+Number(recipient)+'-'+target
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const client=windows.find(c=>c.url.startsWith(self.location.origin+'/'))
  if(client){
   await client.focus()
   client.postMessage({notice:hash})
  }else await self.clients.openWindow('/'+hash)
 })())
})
