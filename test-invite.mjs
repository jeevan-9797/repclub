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

const changeFor=(values,unit='kg')=>browser.periodChange(values.map((value,i)=>({d:'2026-01-0'+(i+1),value})),unit)
assert.match(changeFor([40,65,50]),/\+10 kg · \+25%/)
assert.match(changeFor([60,57.5]),/-2.5 kg · -4.17%/)
assert.match(changeFor([8,8],'reps'),/0 reps · 0%/)
assert.match(changeFor([0,5]),/\+5 kg · No % from zero/)
assert.match(changeFor([20,30],'min'),/\+10 min · \+50%/)
assert.match(changeFor([0]),/One day logged/)
assert.match(changeFor([]),/No logs/)
console.log('Period changes, zero baselines and missing history passed.')
