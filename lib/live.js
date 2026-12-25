import {get} from '@vercel/blob'

// Fast path for connections on this instance. Conditional reads reconcile
// other instances without downloading an unchanged chat history.
const watchers=new Set()
export function readState(tag,fetchBlob=get){
 return fetchBlob('club/state.json',{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'},...(tag?{ifNoneMatch:tag}:{})})
}
export function publish(data){
 for(const listener of watchers)listener(data)
}
export async function stream(res,data,uid,etag,revision,read=readState){
 const key=data.keys[uid-1]
 res.setHeader('Content-Type','text/event-stream; charset=utf-8')
 res.setHeader('Cache-Control','private, no-cache, no-store, no-transform')
 res.setHeader('X-Accel-Buffering','no')
 res.flushHeaders?.()
 res.write('retry: 1200\n\n')
 let last='',closed=false,timer,resolve
 const done=new Promise(r=>{resolve=r})
 function close(){
  if(closed)return
  closed=true
  clearTimeout(timer)
  clearTimeout(limit)
  watchers.delete(update)
  if(!res.writableEnded&&!res.destroyed)res.end()
  resolve()
 }
 function update(state){
  if(closed||res.destroyed||state.keys[uid-1]!==key)return close()
  const next=revision(state,uid)
  if(next!==last){
   last=next
   res.write('data: '+next+'\n\n')
  }
 }
 async function reconcile(){
  if(closed)return
  try{
   const result=await read(etag)
   if(closed)return
   if(result?.stream){
    etag=result.blob.etag
    update(await new Response(result.stream).json())
   }
   if(!closed)res.write(': alive\n\n')
  }catch{return close()}
  if(!closed)timer=setTimeout(reconcile,1800)
 }
 const limit=setTimeout(close,50000)
 res.once('close',close)
 watchers.add(update)
 update(data)
 if(!closed)timer=setTimeout(reconcile,1800)
 await done
}
