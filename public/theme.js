const systemTheme=matchMedia('(prefers-color-scheme: dark)')
let appearance='dark'
try{appearance=localStorage.getItem('repclub-appearance')||'dark'}catch{}
function applyAppearance(){
 const dark=appearance==='dark'||(appearance==='system'&&systemTheme.matches)
 document.documentElement.dataset.theme=dark?'dark':'light'
 document.querySelector('meta[name="theme-color"]').content=dark?'#070606':'#f6f4f2'
}
applyAppearance()
systemTheme.addEventListener('change',applyAppearance)
function selectAppearance(value){
 appearance=value
 try{localStorage.setItem('repclub-appearance',value)}catch{}
 applyAppearance()
 document.querySelectorAll('[data-action^="theme:"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.action==='theme:'+value))
}
