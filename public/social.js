function playlistId(raw){
 const value=raw.trim()
 if(!value)return ''
 const match=value.match(/^(?:spotify:playlist:|https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/)([a-zA-Z0-9]{22})\/?(?:[?#].*)?$/)
 if(!match)throw Error('In Spotify, open a playlist and choose Share → Copy link. Paste the open.spotify.com/playlist link here.')
 return match[1]
}
function musicBar(){
 const url='https://open.spotify.com/playlist/'+db.playlist
 return '<div class="musicBar"><div class="musicBadge">'+icon('headphones')+'</div><div><strong>Workout playlist</strong><small>Spotify · Only you</small></div>'+
 (db.playlist?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+icon('play')+'Open Spotify</a>'+button('playlist','<span class="sr">Edit playlist</span>','pencil','musicEdit'):button('playlist','Link playlist','plus','outline'))+'</div>'
}
function editPlaylist(){
 modal('My Spotify playlist','<p>In Spotify, open a playlist and choose Share → Copy link. Paste it here to open it from your dashboard.</p><label>Playlist link<input id="spotify" name="spotify" autocomplete="off" placeholder="https://open.spotify.com/playlist/…" value="'+(db.playlist?'https://open.spotify.com/playlist/'+esc(db.playlist):'')+'"></label><small>Only your profile sees this link. Playback opens in Spotify.</small>'+(db.playlist?button('unlink','Clear link','unlink','outline'):''),'playlist','Save playlist')
}
let photoFile=null
function choosePicture(){
 photoFile=null
 modal('Profile picture','<div id="portraitPreview">'+avatar(uid)+'</div><p>Choose an avatar or add a photo. Your crew will see it in chats, posts and the dashboard.</p><div class="picks">'+Array.from({length:8},(_,i)=>'<label><input type="radio" name="preset" aria-label="Avatar '+(i+1)+'" value="'+(i+1)+'">'+preset(i+1)+'</label>').join('')+'</div><label>Upload a photo<input id="portrait" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Photos are cropped to a square before upload.</small>','avatar','Save picture')
}
async function previewPhoto(input){
 const file=input.files[0]
 if(!file)return
 const form=input.form,save=form.querySelector('.confirm')
 save.disabled=true;photoFile=null
 form.querySelectorAll('[name=preset]').forEach(el=>el.checked=false)
 $('#error').textContent=''
 try{
  if(file.size>20000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error()
  const image=await createImageBitmap(file)
  const side=Math.min(image.width,image.height)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=448
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,448,448)
  ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,448,448)
  image.close()
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.87))
  if(!blob)throw Error()
  if(form.isConnected&&input.files[0]===file){
   photoFile=blob;canvas.className='avatar';$('#portraitPreview').replaceChildren(canvas)
  }
 }catch{
  if(form.isConnected){input.value='';$('#portraitPreview').innerHTML=avatar(uid);throw Error('Choose a JPEG, PNG or WebP photo up to 20 MB.')}
 }finally{save.disabled=false}
}
let chatTimer,chatEpoch=0,liveConnection
function unread(to){
 const id=db.latest?.[to]
 try{return id&&localStorage.getItem('read-'+uid+'-'+to)!==id}catch{return false}
}
function updateBadge(){
 const count=Object.keys(db.latest||{}).filter(unread).length
 const button=$('.chatOpen')
 if(button){
  button.classList.toggle('hasUnread',count>0)
  button.setAttribute('aria-label',count?'Chat · '+count+' unread conversations':'Chat')
 }
}
const drafts=new Map()
function rememberDraft(){
 const input=$('#message')
 if(input)drafts.set(input.dataset.thread,input.value)
}
function stopChat(){
 liveConnection?.close()
 liveConnection=null
 clearInterval(chatTimer)
 chatEpoch++
}
function startChat(){
 if(!dialog.open||!$('#thread')||document.hidden||liveConnection)return
 function fallback(){
  if(!$('#liveStatus'))return
  $('#liveStatus').textContent='Reconnecting…'
  clearInterval(chatTimer)
  chatTimer=setInterval(()=>{if(!document.hidden)updateThread().catch(showError)},4000)
 }
 if(!window.EventSource){fallback();return}
 const source=liveConnection=new EventSource('/api/live/'+uid)
 let revision=''
 source.onmessage=e=>{
  if(liveConnection!==source||!$('#liveStatus'))return
  clearInterval(chatTimer)
  $('#liveStatus').textContent='Live'
  if(e.data!==revision){
   revision=e.data
   updateThread().catch(()=>{revision='';fallback()})
  }
 }
 source.onerror=()=>{if(liveConnection===source)fallback()}
}
document.addEventListener('visibilitychange',()=>document.hidden?stopChat():startChat())
window.addEventListener('pagehide',stopChat)
window.addEventListener('pageshow',startChat)
dialog.addEventListener('close',()=>{rememberDraft();stopChat()})
function fitChat(){
 const thread=$('#thread')
 if(!dialog.open||!thread)return
 const atEnd=thread.scrollHeight-thread.scrollTop-thread.clientHeight<55
 const viewport=window.visualViewport
 const height=viewport?.height||window.innerHeight
 dialog.style.setProperty('--chat-height',height+'px')
 dialog.style.setProperty('--chat-top',(viewport?.offsetTop||0)+'px')
 dialog.classList.toggle('shortChat',height<470)
 if(atEnd)thread.scrollTop=thread.scrollHeight
}
window.visualViewport?.addEventListener('resize',fitChat)
window.visualViewport?.addEventListener('scroll',fitChat)
window.addEventListener('resize',fitChat)
function openChat(to){
 rememberDraft();stopChat()
 const rooms=[{id:0,name:'Everyone · Crew chat'},...users.filter(u=>u.id!==uid)]
 const recipient=rooms.find(r=>r.id===to)
 if(!recipient)return
 const key=uid+'-'+to
 const options=rooms.map(r=>'<option value="'+r.id+'" '+(r.id===to?'selected':'')+'>'+esc(r.name)+'</option>').join('')
 modal('Messages','<div class="recipient">'+(to?avatar(to):'<span class="avatar mascot">'+icon('users')+'</span>')+'<select id="room" aria-label="Conversation">'+options+'</select></div><small>'+(to?'Direct chat with '+esc(recipient.name):'Shared with all four crew members')+'</small><div id="thread" role="log" aria-live="polite"><p>Loading messages…</p></div><label class="sr" for="message">Message</label><input id="message" data-thread="'+key+'" required autocomplete="off" maxlength="1000" placeholder="'+esc(to?'Message '+recipient.name:'Message everyone')+'" value="'+esc(drafts.get(key)||'')+'">','chat','Send')
 $('#form small').insertAdjacentHTML('beforeend','<span id="liveStatus">Connecting…</span>')
 $('#form [data-action=close]').setAttribute('aria-label','Close chat')
 $('#message').setAttribute('enterkeyhint','send')
 fitChat()
 updateThread(false,true).catch(showError)
 startChat()
}
function bubble(m){
 const mine=m.user===uid,from=users.find(u=>u.id===m.user)
 const time=new Date(m.created).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
 const action=mine?button('unsend:'+esc(m.id),'Unsend','','unsend'):''
 return '<article class="bubble '+(mine?'mine':'')+'">'+(mine?'':avatar(m.user))+'<div><small>'+(mine?'You':esc(from?.name))+' · '+esc(time)+action+'</small><div>'+esc(m.text)+'</div></div></article>'
}
async function unsend(id){
 const box=$('#thread'),to=+$('#room').value
 if(!box.list?.some(m=>m.id===id&&m.user===uid))return
 if(!confirm('Unsend this message? It will disappear for everyone in this chat.'))return
 await api('unsend',{to,id})
 if(box.isConnected)await updateThread()
}
async function updateThread(older=false,scroll=false){
 const box=$('#thread')
 if(!box||!dialog.open)return
 const epoch=++chatEpoch
 const to=+$('#room').value
 // Reconcile the entire visible history, including unsent messages on older pages.
 const limit=Math.max(50,(box.list?.length||0)+(older?50:0))
 const {items,earlier,latest}=await api('messages',{to,limit})
 if(epoch!==chatEpoch||!box.isConnected||!dialog.open)return
 db.latest=latest
 if(!older&&latest?.[to])try{localStorage.setItem('read-'+uid+'-'+to,latest[to])}catch{}
 for(const option of $('#room').options){
  const name=option.value==='0'?'Everyone · Crew chat':users.find(u=>u.id===+option.value)?.name
  option.textContent=(unread(option.value)?'● ':'')+name
 }
 updateBadge()
 if(box.list?.length===items.length&&box.earlier===earlier&&items.every((m,i)=>m.id===box.list[i].id))return
 const oldHeight=box.scrollHeight,oldTop=box.scrollTop
 const nearEnd=oldHeight-box.clientHeight-oldTop<55
 box.list=items
 box.earlier=earlier
 box.innerHTML=(box.earlier?button('older','Earlier messages','','link'):'')+(box.list.map(bubble).join('')||'<div class="emptyChat">'+icon('messages-square')+'<p>No messages yet</p></div>')
 icons()
 box.scrollTop=older?oldTop+box.scrollHeight-oldHeight:scroll||nearEnd?box.scrollHeight:oldTop
}
if(document.querySelector(".chatOpen"))updateBadge()
