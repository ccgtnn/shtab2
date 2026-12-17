import type {Hit} from '../animation/arena.ts'
import type {motion} from '../animation/motion.ts'
import {particleCount} from '../animation/presets.ts'
import type {Circle} from './aim.ts'
import type {ArrowPen} from './arrowPaint.ts'

const colors={flesh:0xff5248,stone:0xd8b997,metal:0xffce58,shield:0x53cbff}
function burst(g:ArrowPen,m:ReturnType<typeof motion>,r:number,hit:Hit){
  const {material,params:{sparks:count}}=hit
  const color=colors[material]
  const {point:{x,y},dx,dy,age}=m
  const flash=Math.max(0,1-age/96)
  if(flash){
    g.circle(x,y,r*(.8-.52*flash)).fill({color,alpha:.28*flash})
    g.circle(x,y,r*.32*flash).fill({color:0xfff9da,alpha:flash})
    for(const side of [-1,1]){
      const length=r*flash*.96*side
      g.moveTo(x,y).lineTo(x-dy*length,y+dx*length)
        .stroke({width:3*flash,color,alpha:flash})
    }
  }
  if(material==='shield' && age<320){
    const u=age/320
    g.circle(x,y,r*(.2+2.4*u)).stroke({color,width:4-3*u,alpha:1-u})
  }
  // Fixed spread per spark, so pause and slow motion preserve each trajectory.
  for(let k=0,n=particleCount(count);k<n;k++){
    const t=age/(hit.pulse?210+24*(k%6):260+37*(k%6))
    if(t>=1)continue
    const angle=(k%2?1:-1)*(.58+((k*17)%23)/20)
    const along=Math.cos(angle), across=Math.sin(angle)
    const vx=dx*along-dy*across, vy=dy*along+dx*across
    const length=r*(1.1+(k%5)*.34)*t*(2-t)
    const tail=Math.min(length,(1-t)*r*.42)
    const px=x+vx*length, py=y+vy*length+r*t*t*.76
    if(material==='flesh'){
      g.circle(px,py,(1.1+k%3*.45)*(1-t)).fill({color:k%2?color:0xc93243,alpha:1-t})
      continue
    }
    if(material==='stone'){
      const size=r*.12*(1-t)
      if(k%2)g.circle(px,py,r*(.1+t*.3)).fill({color,alpha:.32*(1-t)})
      else g.poly([{x:px-size,y:py},{x:px+size,y:py-size},{x:px,y:py+size}]).fill({color,alpha:1-t})
      continue
    }
    if(material==='shield'){
      g.circle(px,py,5*(1-t)).fill({color,alpha:.22*(1-t)})
      g.circle(px,py,2.6*(1-t)).fill({color:k%2?color:0xe0ffff,alpha:1-t})
      continue
    }
    g.moveTo(px,py).lineTo(px-vx*tail,py-vy*tail)
      .stroke({width:(1-t)*2.6,cap:'round',color:k%3?0xffbb57:0xfff9da,alpha:1-t*t})
  }
}

export function drawTrail(g:ArrowPen,m:ReturnType<typeof motion>,a:Circle,hit:Hit,rear=0){
  const {attacker:u,dx,dy,trail}=m
  if(trail>.001 && m.flight){
    // Sample backwards from the visible rear rim, never ahead of the dash.
    const radius=a.r*u.scale
    const head=m.offset-radius
    const length=Math.min(head+rear+a.r*hit.params.pull,radius*(1+2*trail))
    let last=m.flight.at(head)
    for(let i=1;i<=10 && length>0;i++){
      const next=m.flight.at(head-length*i/10)
      const fade=1-(i-1)/10
      g.moveTo(last.x,last.y).lineTo(next.x,next.y)
        .stroke({color:m.color,alpha:trail*.31*fade*fade,width:radius*.52*fade,cap:'round'})
      last=next
    }
  }else if(trail>.001){
    for(const side of [-.62,0,.62]){
      const x=u.x-dy*a.r*side,y=u.y+dx*a.r*side
      const len=a.r*(1+trail*(side?1.1:1.6))
      g.moveTo(x,y).lineTo(x-dx*len,y-dy*len)
        .stroke({color:m.color,alpha:trail*.27,width:a.r*(side ? .15:.49),cap:'round'})
    }
  }
}

export function drawContact(g:ArrowPen,m:ReturnType<typeof motion>,a:Circle,b:Circle,hit:Hit){
  const {target:v,age}=m
  if(age<0)return
  const color=colors[hit.material]
  const duration=hit.material==='flesh'?76:115
  if(age<duration)g.circle(v.x,v.y,b.r).fill({color,alpha:.7*(1-age/duration)**2})
  if(hit.material==='shield' && age<300){
    const alpha=Math.sin(Math.PI*age/300)
    g.circle(v.x,v.y,b.r*1.09).fill({color,alpha:.24*alpha})
      .stroke({width:3,color,alpha})
  }
  burst(g,m,Math.min(a.r,b.r),hit)
}
