import {echoPose,flight,orbit,ease,clamp,type Blade} from '../animation/blades.ts'
import type {Circle} from './aim.ts'
import {type Pen,type Atlas,sprite,impact,parchment} from './amber.ts'

function sand(c:Pen,art:Atlas,t:number,p:Circle,to:{x:number,y:number},face:CanvasImageSource){
  const end={x:(to.x-p.x)/p.r,y:(to.y-p.y)/p.r}
  const zero={x:0,y:0}
  if(t<.32){
    c.save();c.rotate(-t*2.2)
    const r=1-ease(t/.32)
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip()
    c.drawImage(face,-1,-1,2,2);c.restore()
  }
  sprite(c,art,'vortex',0,0,4.4*(1-ease(t/.63)),-t*4.6,1-t)
  for(let i=15;i>=0;i--){
    const u=t*1.53-i*.032
    if(u<=0||u>=1)continue
    const q=flight(u,zero,end,1.18)
    sprite(c,art,'vortex',q.x,q.y,1.32-i*.048,6*u+i*.76,i?.13:.69)
  }
  c.save();c.globalCompositeOperation='lighter'
  for(let i=0;i<260;i++){
    const a=i*2.4,u=clamp(1.49*t-(i%37)*.013)
    const r=(i%13)/13*((1-u)**3+.22*Math.sin(Math.PI*u))
    const q=flight(u,zero,end,1.2+.38*Math.sin(i*.51)+.17*Math.cos(i))
    const s=(.011+.006*(i%5))*(1-u**4)
    c.fillStyle=i%3?'#ffad3c':'#ffe6a8'
    c.beginPath();c.arc(q.x+r*Math.cos(a+u*6),q.y+r*Math.sin(a+u*6),s,0,2*Math.PI);c.fill()
  }
  c.restore()
  sprite(c,art,'burst',end.x,end.y,2.8,t*.5,ease((t-.53)/.27))
}
function slash(c:Pen,art:Atlas,t:number,angle:number){
  if(t<0||t>=1)return
  c.save();c.rotate(angle)
  const u=ease(t*4.7)
  c.beginPath();c.rect(-2.4,-1.4,4.8*u,2.8);c.clip()
  sprite(c,art,'cut',0,0,4.25+.36*t,0,1-t*t)
  sprite(c,art,'burst',-1.92+3.84*u,0,1.3,0,(1-u)*.84)
  c.restore()
}
function twins(c:Pen,art:Atlas,t:number){
  c.save();c.globalAlpha*=ease(t*6)
  for(const i of [0,1]){
    const v=orbit(t,i)
    sprite(c,art,'wake',0,0,4.35,v.angle+1.88,.8)
    sprite(c,art,'knife',v.x,v.y,1.52*v.scale,v.angle+2.43)
  }
  c.restore()
  impact(c,art,(t-.69)*3,.8)
}
function echoes(c:Pen,art:Atlas,t:number,count:number){
  const size=2.4/Math.max(1,Math.sqrt(count/4))
  sprite(c,art,'vortex',0,0,5.1-1.7*t,-2.8*t,.77*ease(t*6))
  for(let i=0;i<count;i++){
    const v=echoPose(t,i,count)
    c.save();c.translate(v.x,v.y)
    if(v.mirror)c.scale(-1,1)
    sprite(c,art,'ghost',0,0,size*(.76+.21*ease(t*5)+v.y*.07),.08*Math.sin(i+t*6),v.alpha)
    c.restore()
  }
  impact(c,art,(t-.65)*2.8)
}
export function drawBlades(c:Pen,kind:Blade,t:number,p:Circle,count:number,art:Atlas,face?:CanvasImageSource,to?:{x:number,y:number}){
  c.save();c.translate(p.x,p.y);c.scale(p.r,p.r)
  c.globalAlpha*=clamp((1-t)*5)
  switch(kind){
    case 'shadow':if(face&&to)sand(c,art,t,p,to,face);break
    case 'scroll':parchment(c,art,t);break
    case 'stab':{
      const reach=1.94-1.01*ease(t*5)+.58*ease((t-.37)*2)
      sprite(c,art,'wake',0,0,3.62,-1+t*2,.65*(1-t))
      const side=p.x>p.r*3?1:-1
      c.save();c.scale(-side,1)
      sprite(c,art,'dagger',reach,-.68*reach,2.1,Math.PI+.32-.31*t,1-ease((t-.48)*2))
      c.restore()
      impact(c,art,t)
      break
    }
    case 'phase':
      slash(c,art,t*1.17+.08,-.76)
      if(count)slash(c,art,(t-.21)*1.27,.76)
      impact(c,art,t,.86)
      break
    case 'dance':twins(c,art,t);break
    case 'echo':echoes(c,art,t,count)
  }
  c.restore()
}
