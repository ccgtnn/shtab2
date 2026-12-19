import type {Back} from './deckLook.ts'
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
export function back(c:Pen,w:number,h:number,style:Back='star'){
  c.save();c.scale(w/70,h/100)
  if(style!=='star'){ornate(c,style);c.restore();return}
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

function ornate(c:Pen,style:Exclude<Back,'star'>){
  const [dark,light,metal]={
    frost:['#071937','#21869c','#baf8ff'],
    ember:['#310d24','#bc4221','#ffda86'],
    eclipse:['#180b33','#7539a3','#edc9ff']
  }[style]
  const g=c.createRadialGradient(0,0,3,0,0,54)
  g.addColorStop(0,light);g.addColorStop(1,dark)
  c.fillStyle=g;c.strokeStyle=metal;c.lineWidth=1.6
  c.beginPath();c.roundRect(-34,-49,68,98,6);c.fill();c.stroke()
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign)
    line(c,[-31,0,-31,40,-25,46,25,46,31,40,31,0],metal,.7)
    for(const x of [-1,1]){
      line(c,[x*28,37,x*28,12,0,42,x*24,42,x*10,28],metal,.75)
      line(c,[x*25,34,x*22,37,x*25,40,x*28,37],metal,1,true)
    }
    c.restore()
  }
  ring(c,25,metal,.7);ring(c,21,metal,1.3)
  if(style==='frost'){
    for(let i=0;i<6;i++){
      line(c,[0,0,0,-25],metal,2)
      line(c,[-6,-17,0,-11,6,-17],metal,2)
      line(c,[0,-14,4,-6,0,-2,-4,-6],metal,1,true)
      c.rotate(Math.PI/3)
    }
  }else if(style==='ember'){
    c.beginPath();c.moveTo(0,-19)
    c.bezierCurveTo(2,-8,-20,0,-9,13)
    c.bezierCurveTo(5,27,21,4,9,-6)
    c.quadraticCurveTo(10,1,4,3);c.quadraticCurveTo(9,-9,0,-19)
    c.fillStyle=metal;c.fill()
    line(c,[0,0,-5,10,0,16,5,10],light,1,true)
  }else{
    c.fillStyle=metal;c.beginPath();c.arc(0,0,16,0,tau);c.fill()
    c.fillStyle=dark;c.beginPath();c.arc(5,-4,14,0,tau);c.fill()
    c.translate(6,-4);compass(c,10,metal)
  }
  glow(c,0,0,8,'#fff9')
}
