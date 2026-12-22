import {echoPose,flight,type Blade} from '../animation/blades.ts'
import type {Circle} from './aim.ts'
import {type Pen,knife,shine,parchment,slash,clamp} from './amber.ts'

function portrait(c:Pen,image:CanvasImageSource,alpha:number){
  c.save();c.globalAlpha*=alpha
  c.beginPath();c.ellipse(0,0,.78,.95,0,0,Math.PI*2);c.clip()
  c.drawImage(image,-.95,-.95,1.9,1.9)
  c.fillStyle='#2b130778';c.fillRect(-1,-1,2,2)
  c.lineWidth=.08;c.strokeStyle='#ffbc4f';c.stroke()
  c.restore()
}
function dust(c:Pen,t:number){
  for(let i=0;i<38;i++){
    const angle=i*2.4,u=clamp(t*1.33-(i%5)*.067)
    const d=(.55+(i%7)*.24)*Math.sqrt(u)
    const s=(1-u)*(.035+.019*(i%4))
    c.fillStyle=['#fff6be','#ff9d0a','#914011','#ffcd56'][i%4]
    c.fillRect(d*Math.cos(angle),d*Math.sin(angle)+u*u*.63,s,s*1.6)
  }
}
function sand(c:Pen,t:number,p:Circle,to:{x:number,y:number},face:CanvasImageSource){
  const end={x:(to.x-p.x)/p.r,y:(to.y-p.y)/p.r}
  const zero={x:0,y:0}
  portrait(c,face,clamp(1-3.7*t))
  for(let i=0;i<460;i++){
    const a=i*2.4,u=clamp(1.49*t-(i%37)*.013)
    const w=Math.sin(Math.PI*u),r=(i%13)/13*((1-u)**3+.18*w)
    const q=flight(u,zero,end,1.2+.32*Math.sin(i*.51)+.14*Math.cos(i))
    const s=(.016+.009*(i%5))*(1-u**4)
    c.fillStyle=['#180f09','#ffb519','#2b160e','#ffdf89','#ad5508'][i%5]
    c.beginPath()
    c.arc(q.x+r*Math.cos(a+u*6),q.y+r*Math.sin(a+u*6),s*.64,0,2*Math.PI)
    c.fill()
  }
  const core=flight(clamp(1.3*t),zero,end,1.2)
  shine(c,core.x,core.y,.56)
}
export function drawBlades(c:Pen,kind:Blade,t:number,p:Circle,count:number,face?:CanvasImageSource,to?:{x:number,y:number}){
  c.save();c.translate(p.x,p.y);c.scale(p.r,p.r)
  c.globalAlpha*=clamp((1-t)*5)
  switch(kind){
    case 'shadow':if(face&&to)sand(c,t,p,to,face);break
    case 'scroll':parchment(c,t);break
    case 'stab':
      c.save();c.rotate(.8);c.translate(0,-.85+1.16*clamp(t*5)-.75*t*t)
      c.rotate(Math.PI);c.scale(1.25,1.25);knife(c);c.restore()
      dust(c,t);break
    case 'phase':
      slash(c,t*1.24+.04,-.76)
      if(count)slash(c,(t-.21)*1.27,.76)
      dust(c,t);break
    case 'dance':
      for(const side of [0,Math.PI]){
        c.save();c.rotate(side+4.7*t)
        c.globalAlpha*=clamp(t*9)
        for(let i=0;i<12;i++){
          c.strokeStyle='rgba(255,159,16,'+(.02+i*.026)+')'
          c.lineWidth=.11-i*.006
          c.beginPath();c.arc(0,0,1.2,-1.65+i*.13,-1.5+i*.13);c.stroke()
        }
        c.translate(1.2,-.77);knife(c);c.restore()
      }
      break
    case 'echo':
      if(face)for(let i=0;i<count;i++){
        const v=echoPose(t,i,count)
        c.save();c.translate(v.x,v.y);c.scale(.76,.76)
        c.globalAlpha*=v.alpha;shine(c,0,0,1.36);portrait(c,face,.93);c.restore()
      }
      if(t>.52){shine(c,0,0,1.3);dust(c,(t-.52)*2)}
  }
  c.restore()
}
