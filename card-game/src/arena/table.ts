import type {Board} from './layout.ts'
type Pen=CanvasRenderingContext2D
const tau=Math.PI*2
export function line(c:Pen,points:number[],ink:string,width=1,fill=false){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(fill){c.fillStyle=ink;c.fill()}
  else{c.strokeStyle=ink;c.lineWidth=width;c.stroke()}
}
export function ring(c:Pen,r:number,ink:string,width=1){
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=ink;c.lineWidth=width;c.stroke()
}
export function glow(c:Pen,x:number,y:number,r:number,ink:string){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,ink);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
export function compass(c:Pen,r:number,ink:string){
  c.save()
  for(let i=0;i<8;i++){
    const h=r*(i%2?.54:1)
    line(c,[0,-h,-r*.14,0,0,r*.08,r*.14,0,0,-h],ink,1,true)
    line(c,[0,-h,0,0,r*.14,0,0,-h],'#4d2b4566',1,true)
    c.rotate(tau/8)
  }
  c.restore()
}
export function table(c:Pen,b:Board){
  const {w,h,mid}=b
  const r=Math.min(w*.465,h*.423)
  let seed=12
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const g=c.createLinearGradient(0,0,0,h)
  ;['#080917','#28192f','#12172b','#102734','#050913'].forEach((color,i)=>g.addColorStop(i/4,color))
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.save()
  c.globalCompositeOperation='screen'
  for(let i=0;i<330;i++){
    const x=w*rand(),y=h*rand()
    const d=Math.abs(Math.hypot(x-w/2,y-mid)-r)
    if(d<r*.55)glow(c,x,y,r*(.02+rand()*.44),y>mid?'#0c8c9320':'#9e538a1a')
  }
  c.restore()
  for(let i=0;i<w*h/390;i++){
    const x=w*rand(),y=h*rand(),d=rand()
    if(d>.992){c.save();c.translate(x,y);compass(c,4,'#ffda9399');c.restore()}
    else{c.fillStyle=d>.86?'#ecd49e88':'#c4b6ec38';c.fillRect(x,y,d*1.6,d*1.6)}
  }
  c.save()
  c.translate(w/2,mid)
  c.fillStyle='#060e1f80';c.beginPath();c.arc(0,0,r,0,tau);c.fill()
  for(const k of [1.04,1,.985,.933,.89,.58,.566,.33,.265]){
    ring(c,r*k,k===1?'#eac38380':'#d4bd9340',k===.985?2:1)
  }
  for(let i=0;i<120;i++){
    const L=i%5===0?.932:.963
    line(c,[0,-r*.981,0,-r*L],'#d7be8688',i%5?1:2)
    if(i%10===0){
      line(c,[0,-r*1.038,-.02*r,-r,0,-r*.962,.02*r,-r,0,-r*1.038],'#ffdb8a98')
      line(c,[0,-r*.89,r*.77,r*.445,-r*.77,r*.445,0,-r*.89],'#dbba880e')
    }
    c.rotate(tau/120)
  }
  compass(c,r*.55,'#cfb67921')
  c.restore()
  for(const x of [0,w]){
    const edge=c.createLinearGradient(x,0,x===0?w*.22:w*.78,0)
    edge.addColorStop(0,'#030714da');edge.addColorStop(1,'#04061400')
    c.fillStyle=edge;c.fillRect(Math.min(x,w*.78),0,w*.22,h)
  }
  const m=w/2
  for(const sign of [-1,1]){
    c.save();c.translate(m,mid);c.scale(sign,1)
    line(c,[0,0,m,0],'#af925994')
    for(const x of [27,36,44]){
      line(c,[x,-3,x+3,0,x,3,x-3,0],'#daba76',1,true)
    }
    c.restore()
  }
  c.save();c.translate(m,mid);glow(c,0,0,37,'#e4964340')
  ring(c,13,'#b3a16e');compass(c,22,'#ffe1a0');c.restore()
  for(const x of [6,w-6])line(c,[x,0,x,h],'#cdad703d')
}
export function back(c:Pen,w:number,h:number){
  c.save();c.scale(w/70,h/100)
  const g=c.createLinearGradient(-34,-50,34,50)
  ;['#553051','#151533','#263254'].forEach((ink,i)=>g.addColorStop(i/2,ink))
  c.fillStyle=g;c.beginPath();c.roundRect(-34,-49,68,98,6);c.fill()
  c.lineWidth=2;c.strokeStyle='#ccaf73';c.stroke()
  for(const i of [1,-1]){
    c.save();c.scale(1,i)
    line(c,[-30,0,-30,-44,30,-44,30,0],'#c6976a')
    line(c,[-28,-32,-15,-42,0,-31,15,-42,28,-32,0,-5,-28,-32],'#aa775a')
    line(c,[0,-40,-24,0,0,40,24,0,0,-40],'#9a7284')
    c.restore()
  }
  ring(c,20,'#f8cd87');ring(c,16,'#bf906b');compass(c,26,'#f5d593')
  glow(c,0,0,10,'#ffffff');c.restore()
}
