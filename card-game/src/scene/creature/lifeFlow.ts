import {lifeActionTime,lifeTiming} from '../../animation/lifeTiming.ts'
import {pigments,type Pigment} from './markArt.ts'
import type {Circle} from '../aim.ts'

type Style={lifestealColor:Pigment,lifePower:number,lifeSpeed:number}
export function lifeFlow(c:CanvasRenderingContext2D,from:Circle,to:Circle,amount:number,age:number,s:Style){
  if(amount<=0)return false
  return drawFlow(c,from,to,age*s.lifeSpeed/100,s,amount)
}

type Pen=CanvasRenderingContext2D
export function lifeAction(c:Pen,source:Circle,target:Circle,elapsed:number,ms:number,s:Style){
  // A self effect starts at the lower medallion, not a zero-length path.
  const from=source.x===target.x&&source.y===target.y?{...target,y:target.y+target.r*136/173}:target
  return drawFlow(c,from,source,lifeActionTime(elapsed,ms,s.lifeSpeed),s)
}

function drawFlow(c:Pen,from:Circle,to:Circle,t:number,s:Style,amount?:number){
  if(t<0||t>=lifeTiming.end)return false
  const [light,mid]=pigments[s.lifestealColor]
  const dx=to.x-from.x,dy=to.y-from.y
  const length=Math.max(1,Math.hypot(dx,dy))
  const bend=Math.min(86,length*.24)
  const unit=Math.max(3,Math.min(9,to.r*.13))
  c.save()
  c.globalCompositeOperation='lighter'
  c.lineCap='round'
  if(t<lifeTiming.arrival){
    c.save()
    c.translate(from.x,from.y)
    c.rotate(Math.atan2(dy,dx))
    const head=Math.min(1,t/lifeTiming.head)
    const tail=Math.min(1,(lifeTiming.arrival-t)/(lifeTiming.arrival-lifeTiming.head))
    const opacity=Math.min(1,t*12,tail*2)*s.lifePower/100
    for(let lane=-1;lane<=1;lane++){
      const path=(u:number)=>Math.sin(u*Math.PI)*(bend+lane*unit*2.6*Math.cos(u*10-t*8))
      for(let j=15;j>=0;j--){
        const u=head-j*.024*tail
        if(u<=0)continue
        c.globalAlpha=opacity*(1-j/16)**2*(lane?.55:1)
        c.strokeStyle=lane?light:mid
        c.lineWidth=unit*(lane?.55:2)*(1-j/18)
        c.beginPath()
        c.moveTo(length*u,path(u))
        const v=Math.max(0,u-.026*tail)
        c.lineTo(length*v,path(v))
        c.stroke()
      }
      c.globalAlpha=opacity
      c.fillStyle=light
      c.beginPath();c.arc(length*head,path(head),unit*(lane?.52:1.14),0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  if(t>=lifeTiming.arrival){
    const v=(t-lifeTiming.arrival)/(lifeTiming.end-lifeTiming.arrival)
    c.translate(to.x,to.y)
    c.globalAlpha=Math.min(1,v*6)*(1-v)*s.lifePower/100
    c.strokeStyle=amount===undefined?light:'#70ffb8'
    c.lineWidth=unit*.86
    c.beginPath();c.arc(0,0,to.r*(.75+.6*v),0,Math.PI*2);c.stroke()
    if(amount===undefined){c.restore();return true}
    for(let i=0;i<8;i++){
      c.rotate(Math.PI/4)
      const r=to.r*(.8+.4*v)
      c.fillStyle='#71ffac'
      c.fillRect(r-unit,-unit*.23,2*unit,unit*.46)
      c.fillRect(r-unit*.23,-unit,unit*.46,2*unit)
    }
    c.globalCompositeOperation='source-over'
    c.globalAlpha=Math.min(1,v*10,(1-v)*4)
    c.font='bold '+Math.max(17,to.r*.61)+'px Georgia'
    c.textAlign='center'
    c.strokeStyle='#06271e';c.fillStyle='#86ffaf';c.lineWidth=4
    const y=to.r*(.08-v*.8)
    c.strokeText('+'+amount,0,y);c.fillText('+'+amount,0,y)
  }
  c.restore()
  return true
}
