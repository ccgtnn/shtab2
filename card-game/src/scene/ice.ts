import {snowJet} from './snow.ts'
import {gather,iceBurstMs,icePose,type IceShot} from '../animation/ice.ts'
import {noise,tau,type Pen} from '../summon/stage.ts'
import {stateLayer} from './states/index.ts'
import type {Appearance} from './states/model.ts'
import type {Circle} from './aim.ts'

import {glow,crystal,burst,cap} from './iceArt.ts'
import type {Cast} from '../animation/frost.ts'
import {drawFrost} from './frost.ts'

function trail(c:Pen,s:IceShot,a:Circle,b:Circle,t:number,r:number){
  const stream=s.variant==='stream'
  const dx=b.x-a.x,dy=b.y-a.y,angle=Math.atan2(dy,dx)
  const length=Math.max(1,Math.hypot(dx,dy))
  const head=cap(t),fade=cap(1-(t-1)*3)
  const p=icePose(a,b,head)
  c.save()
  c.globalAlpha*=fade
  c.lineCap='round'
  for(let k=0;k<(stream?5:3);k++){
    const phase=t*10+k*tau/(stream?5:3)
    c.beginPath()
    for(let i=0;i<=26;i++){
      const u=i/26,at=t-u*(stream?.72:.44)
      if(at<0||at>1)continue
      const q=icePose(a,b,at)
      const wave=Math.sin(phase-10*u)*Math.sin(Math.PI*u)*r*(stream?.51:.18)
      c.lineTo(q.x-wave*dy/length,q.y+wave*dx/length)
    }
    c.strokeStyle='#288cff28';c.lineWidth=r*.29;c.stroke()
    c.strokeStyle=k%2?'#7ce4ff99':'#e9ffffb0';c.lineWidth=Math.max(1,r*(k?.037:.085));c.stroke()
  }
  for(let i=0;i<42;i++){
    const u=(noise(i+16)+t*1.3)%1,at=t-u*.62
    if(at<0||at>1)continue
    const q=icePose(a,b,at),w=(noise(i+61)-.5)*r*u*1.8
    crystal(c,q.x-w*dy/length,q.y+w*dx/length,angle+u*3,r*(.035+.09*noise(i))*(1-u))
  }
  if(t<=1){
    glow(c,p.x,p.y,r*(stream?1.12:.88))
    const direction=angle-Math.atan(.46*(1-2*head))
    if(!stream)crystal(c,p.x,p.y,direction,r*.75)
    else for(let i=0;i<6;i++){
      const phase=t*11+i*tau/6
      crystal(c,p.x+Math.cos(phase)*r*.38,p.y+Math.sin(phase)*r*.38,phase,r*.21)
    }
  }
  c.restore()
}

// Flight and contact can be drawn on the arena canvas with its own persistent freeze state.
export function drawIce(c:Pen,s:IceShot,a:Circle,b:Circle){
  const t=(s.elapsed-gather)/s.flight
  const r=Math.max(12,Math.min(a.r,b.r,58))
  c.save()
  c.globalAlpha*=Math.min(1,s.power)*cap(s.elapsed/95)
  if(s.variant==='snow')snowJet(c,a,b,t,r*Math.sqrt(s.power))
  else if(t<1.34)trail(c,s,a,b,t,r*Math.sqrt(s.power))
  const age=s.elapsed-gather-s.flight
  if(s.variant!=='snow'&&age>=0&&age<iceBurstMs)burst(c,b,age/iceBurstMs)
  c.restore()
}

export function iceLayer(field:HTMLElement,style:Appearance){
  let canvas:HTMLCanvasElement|undefined
  const ice=stateLayer({...style,bleed:false,barrier:false,divine:false,freeze:false},{freeze:{start:0,action:'play'}},0)
  return (s:IceShot|Cast|undefined,points:Circle[],w:number,h:number,x:number,y:number)=>{
    if(!s||!('targets' in s?s.intensity:s.power)){
      if(canvas&&!canvas.hidden){canvas.hidden=true;canvas.width=canvas.height=1}
      return
    }
    if(!canvas){
      canvas=document.createElement('canvas')
      canvas.style.pointerEvents='none'
      canvas.id='ice-layer'
      field.append(canvas)
    }
    if(canvas.hidden)canvas.hidden=false
    const dpr=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr)
    const c=canvas.getContext('2d')!
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.translate(x,y)
    if('targets' in s){
      drawFrost(c,s,points,w,h)
      const age=s.elapsed-s.flightMs
      if(age>=0)for(const id of s.targets){
        const b=points[id]
        ice?.(c,b.x,b.y,b.r,age/1000)
      }
      return
    }
    const b=points[s.to],age=s.elapsed-gather-s.flight
    if(age>=0)ice?.(c,b.x,b.y,b.r,age/1000)
    drawIce(c,s,points[s.from],b)
  }
}
