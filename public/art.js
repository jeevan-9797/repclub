function landscape(){
 const canvas=document.querySelector('canvas')
 if(!canvas)return
 const c=canvas.getContext('2d')
 c.scale(2,2)
 let seed=24
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const gradient=c.createLinearGradient(0,0,0,260)
 gradient.addColorStop(0,'#170d08')
 gradient.addColorStop(.45,'#3d1908')
 gradient.addColorStop(.78,'#9e3c09')
 gradient.addColorStop(1,'#ff6a13')
 c.fillStyle=gradient;c.fillRect(0,0,1100,260)
 const glow=c.createRadialGradient(820,108,16,820,108,230)
 glow.addColorStop(0,'rgba(255,152,48,0.92)')
 glow.addColorStop(.36,'rgba(255,106,19,0.42)')
 glow.addColorStop(1,'rgba(255,106,19,0)')
 c.fillStyle=glow;c.fillRect(540,0,560,260)
 c.fillStyle='#ff9a3c';c.beginPath();c.arc(820,108,64,0,Math.PI*2);c.fill()
 function poly(color,points){
  c.fillStyle=color;c.beginPath();for(let p of points)c.lineTo(...p);c.closePath();c.fill()
 }
 function tree(x,y,h,color){
  let points=[[x,y-h]]
  for(let side of [1,-1]){
   let a=[]
   for(let i=1;i<=16;i++)a.push([x+side*h*(.02+i*.008)*(.35+random()*.8),y-h+i*h/16])
   points.push(...(side===1?a:a.reverse()))
  }
  poly(color,points)
 }
 function ridge(color,ys,rough,trees=0){
  const a=[];let dy=0
  for(let x=0;x<=1100;x++){
   let n=x/1100*(ys.length-1),k=Math.floor(n)
   dy=dy*.93+(random()-.5)*rough
   const y=ys[k]+((ys[k+1]||0)-ys[k])*(n-k)+dy
   a.push([x,y])
   if(trees&&random()<.6)tree(x,y+3,trees*(.1+random()),color)
  }
  poly(color,[...a,[1100,260],[0,260]])
 }
 ridge('#5d2409',[60,80,60,90,70,100,67,82,48,91,69,110,94,107,120,99,112,86,80,48,85],3)
 ridge('#3f1909',[60,50,100,60,84,112,82,66,106,121,139,114,126,142,156,125,102,71,86,53,40],3)
 ridge('#2a1209',[30,30,35,56,45,70,93,111,99,125,144,154,175,165,150,169,143,127,121,86,73],2,7)
 ridge('#1d0f0a',[80,90,75,80,105,80,109,132,149,140,168,185,198,190,175,168,159,152,141,122,116],2,15)
 ridge('#130c09',[40,40,40,70,70,89,114,145,159,174,189,207,217,223,225,218,211,190,171,157,138],2,23)
 const black='#0b0908'
 ridge(black,[150,155,139,130,140,140,160,180,196,214,224,244,236,220,207,189,183,193,211,202,190],2)
 for(let i=0;i<90;i++){let x=944+random()*170;tree(x,230,15+random()*(x-935)*1.53,black)}
 for(let i=0;i<55;i++){let x=300+random()*300;tree(x,235,20+random()*(610-x)*.68,black)}
 c.save();c.translate(838,48);c.scale(.92,.92);c.fillStyle=black
 c.fill(new Path2D('M-10 15Q-15 -2 -4 -4Q7 -7 10 3L10 8L14 14L11 15L9 22L2 21L0 26L8 35L13 49L28 39L30 32L36 29L39 32L36 41L14 59Q7 63 1 55L-3 50L-12 73L13 83Q21 86 19 94L9 120L2 142L12 149Q15 153 9 154L-10 149L-7 138L-5 114L4 96L-22 92L-39 116L-48 122L-83 124L-90 135L-93 134L-90 114L-78 114L-56 108L-50 109L-37 78L-33 68L-27 43L-41 49L-44 65L-43 73L-49 76L-52 68L-50 43L-30 29Q-25 23 -13 22Z'))
 c.restore()
 for(let [x,y,w] of [[680,44,8],[705,61,5],[653,57,4],[934,37,6]])poly('#2e160a',[[x-w,y-3],[x,y],[x+w,y-4],[x,y+2]])
 const shade=c.createLinearGradient(80,0,820,0)
 shade.addColorStop(0,'#120e0b');shade.addColorStop(.38,'#120e0bf0');shade.addColorStop(.75,'#120e0b44');shade.addColorStop(1,'#120e0b00')
 c.fillStyle=shade;c.fillRect(0,0,1100,260)
 let pixels=c.getImageData(0,0,2200,520)
 for(let i=0;i<pixels.data.length;i+=4){let d=(random()-.5)*14;for(let j=0;j<3;j++)pixels.data[i+j]+=d}
 c.putImageData(pixels,0,0)
}
