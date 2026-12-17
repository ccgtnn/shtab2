import {ChainLayer} from './chains.ts'
import { Graphics, type Sprite, type Text } from 'pixi.js'
import type { Hit } from '../animation/arena'
import {drawTrail,drawContact} from './impactPaint.ts'
import type { Timeline } from '../animation/timeline'

export class ImpactLayer {
  chain=new ChainLayer()
  trails=new Graphics()
  light=new Graphics()
  x=0
  y=0
  clear(){
    this.chain.clear()
    this.trails.clear()
    this.light.clear()
    this.x=this.y=0
  }
  draw(hit:Hit,timeline:Timeline,units:Sprite[],labels:Text[],deadHero:boolean){
    const {from,to,elapsed,times}=hit
    const sample=timeline.sample(hit)
    const {a,b,m}=sample
    if(hit.pulse)this.chain.draw(hit,sample,timeline.points)
    const {attacker:u,target:v,dx,dy,age}=m
    if(elapsed<times.release){
      const target=units[to]
      target.position.set(v.x,v.y)
      target.rotation=v.angle
      if(!hit.pulse){
        const attacker=units[from]
        attacker.position.set(u.x,u.y)
        attacker.rotation=u.angle
        attacker.scale.set(a.r/140.5*u.scale)
        drawTrail(this.trails,m,a,hit)
      }
      if(age>=0 && deadHero){
        const fade=Math.min(1,Math.max(0,(elapsed-times.bounce)/145))
        target.visible=fade<1
        target.alpha=1-fade
        target.scale.set(b.r/140.5*(1-fade*.55))
      }
    }
    if(age<0)return
    this.x+=dx*m.shake
    this.y+=dy*m.shake
    if(hit.pulse?.storm?.spell||hit.pulse?.kind==='fire')return
    drawContact(this.light,m,a,b,hit)
    if(hit.pulse)return
    const t=age/(times.end-times.contact)
    const pop=Math.min(1,age/125)
    for(const i of hit.counter?[from,to]:[to]){
      const l=labels[i], r=(i===from?a.r:b.r)*160/140.5
      l.visible=true
      l.alpha=Math.min(1,3*(1-t))
      l.scale.set(Math.min(1.12,Math.max(.65,r/38))*(1-.55*(1-pop)**3+.33*Math.sin(pop*Math.PI)))
      // Anchor damage at the collision, independent of the returning sprite.
      const side=i===from?-1:1
      const distance=i===from?a.r:b.r
      l.position.set(m.point.x+side*m.nx*distance+(hit.counter?0:r*1.35*t*(2-t)),Math.max(24,m.point.y+side*m.ny*distance-r*.92*t*(2-t)))
    }
  }
}
