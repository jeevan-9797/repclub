import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'

// Run the entire classic browser script so a global named "history" cannot
// silently break direct links while the manual sign-in form still works.
const key='e'.repeat(64)
const calls=[]
const nativeHistory={replaceState(a,b,url){calls.push(url)}}
const fake={addEventListener(){}}
const browser={FormData,
 history:nativeHistory,location:{hash:'#join='+key},addEventListener(){},
 document:{...fake,querySelector(){return fake}},
 setInterval(){},setTimeout(){},clearTimeout(){},lucide:{createIcons(){}},
 async fetch(url,options){
  calls.push(url)
  if(url==='/api/access')assert.equal(JSON.parse(options.body).key,key)
  return Response.json(url==='/api/access'?{ok:true}:{locked:true})
 }
}
browser.window=browser
vm.runInNewContext(fs.readFileSync('public/app.js','utf8'),browser)
await new Promise(resolve=>setImmediate(resolve))
assert.equal(browser.history,nativeHistory)
assert.deepEqual(calls,['/','/api/access','/api/state'])
console.log('Direct invitation sign-in and browser history passed.')
