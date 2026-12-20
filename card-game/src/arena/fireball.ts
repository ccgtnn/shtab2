import type {Shot} from '../animation/fire.ts'
import {fireTiming} from '../animation/firePath.ts'
import type {Circle} from '../scene/aim.ts'
import type {Art} from './assets.ts'

// Canvas pass for the same sampled path and light textures used in the impact lab.
export function projectileFx(c:CanvasRenderingContext2D,s:Pick<Shot,'kind'|'head'|'age'|'trail'|'charge'>&{hit?:{elapsed:number},impact?:unknown},
  own:Circle,target:Circle,art:Pick<Art,'fire'|'rock'|'trail'|'burst'|'ring'>,power=1){
  if(!power)return
  const light=(alpha:number)=>Math.min(1,alpha*power)
  const timing=fireTiming[s.kind]
  const meteor=s.kind==='meteor'
  if(meteor&&!s.hit){
    const k=s.charge/timing.charge,r=target.r*(1.6-.6*k)
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=light(k*.8)
    c.drawImage(art.ring,target.x-r,target.y-r,2*r,2*r)
    c.restore()
    return
  }
  const charge=s.charge/timing.charge
  const head=s.hit?s.head:{x:own.x,y:own.y-own.r*.78,r:own.r*.41*charge}
  const {x,y,r}=head
  c.save()
  c.globalCompositeOperation='lighter'
  const fade=s.impact?Math.max(0,1-s.age/190):1
  if(fade>0){
    const path=s.trail
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],t=i/path.length
      const w=Math.hypot(b.x-a.x,b.y-a.y),h=r*2.2*t
      c.save()
      c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
      c.globalAlpha=light(t*fade*.74)
      c.drawImage(art.trail,-w*.55,-h/2,w*2.2,h)
      c.restore()
    }
    c.globalAlpha=light(fade)
    c.drawImage(art.fire,x-1.8*r,y-1.8*r,3.6*r,3.6*r)
    if(meteor){
      c.save();c.globalCompositeOperation='source-over'
      c.translate(x,y);c.rotate(s.hit!.elapsed*.006)
      c.drawImage(art.rock,-r,-r,2*r,2*r)
      c.restore()
    }else{
      c.beginPath();c.arc(x,y,r*.49,0,Math.PI*2)
      c.fillStyle='#ffb52c';c.shadowBlur=16;c.shadowColor='#ff7617';c.fill()
    }
  }
  if(s.impact){
    const t=s.age/timing.tail,u=1-(1-t)**3
    const size=target.r*(1.2+u*(meteor?5:3.2))
    c.translate(target.x,target.y)
    c.globalAlpha=light((1-t)**2)
    c.drawImage(art.burst,-size,-size,2*size,2*size)
    for(let i=0;i<24;i++){
      c.rotate(2.4)
      const d=target.r*(.5+u*(1+i%5*.36))
      c.fillStyle=i%2?'#ff8030':'#ffd584'
      c.fillRect(d,0,Math.max(1,target.r*.25*(1-t)),1.8)
    }
  }
  c.restore()
}
