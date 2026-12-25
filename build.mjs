import fs from 'node:fs'
const types={woff2:'font/woff2',js:'text/javascript',svg:'image/svg+xml',html:'text/html',png:'image/png',css:'text/css',webmanifest:'application/manifest+json'}
let assets={}
for(const file of fs.readdirSync('public')){
 const ext=file.split('.').pop()
 if(!types[ext])throw Error(file)
 assets['/'+file]=[types[ext],fs.readFileSync('public/'+file,'base64')]
}
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('worker.js','utf8'))
fs.cpSync('drizzle','dist/drizzle',{recursive:true})
