import {clamp} from './death.ts'
import type {Circle} from '../scene/aim.ts'

export type FireKind='fireball'|'meteor'
export type Frame={width:number,height:number}
export type Entry={x:number,size:number}
export type Scene={own:Circle,enemy:Circle,target:Circle,hero:boolean,frame:Frame}
export const fireTiming={
  fireball:{charge:220,flight:310,tail:680,damage:3},
  meteor:{charge:300,flight:620,tail:1100,damage:6},
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t))

// Pick one incoming ray before launch. The tangent keeps the whole rock clear
// of the hero. On cramped boards reduce the radius instead of bending the path.
export function meteorEntry(side:number,{frame,enemy,target:b,hero}:Scene):Entry{
  const w=frame.width,h=frame.height
  const dx=enemy.x-b.x,dy=b.y-enemy.y,d=Math.hypot(dx,dy)
  const size=Math.min(b.r*(hero?.7:1.02),w*.086,h*.092,59,
    hero?Infinity:Math.max(1,d*.84-enemy.r))
  const tilt=hero?0:Math.asin(Math.min(1,(enemy.r+size)/d))
  const bearing=Math.atan2(dx,dy)
  const preferred=side*.49
  const angle=Math.abs(bearing-preferred)>=tilt?preferred:
    (dx>0?-1:1)*Math.max(.22,tilt-Math.abs(bearing)+.018)
  return {x:(b.x+Math.tan(angle)*(b.y+size*.35))/w,size}
}

export function projectile(kind:FireKind,side:number,t:number,scene:Scene,entry?:Entry):Circle{
  const {own,target:b,frame:{width:w}}=scene
  const u=clamp(t)
  if(kind==='fireball'){
    const x=own.x,y=own.y-own.r*.78
    const dx=x-b.x,dy=y-b.y,n=Math.hypot(dx,dy)||1
    const p=.2*u+.8*u*u
    const r=mix(own.r*.41,Math.min(36,b.r*.55),smooth(u))
    // A transverse bow vanishes with zero slope at impact.
    const bow=side*Math.min(w*.09,n*.15)*6.75*p*(1-p)**2
    const gap=mix(n,b.r+r,p)
    return {x:b.x+(dx*gap+dy*bow)/n,y:b.y+(dy*gap-dx*bow)/n,r}
  }
  const p=.18*u+.82*u*u
  const {x,size}=entry??meteorEntry(side,scene)
  const r=size*(.32+.68*p)
  const dx=w*x-b.x,dy=-size*.35-b.y
  const factor=mix(1,(b.r+size)/Math.hypot(dx,dy),p)
  return {x:b.x+dx*factor,y:b.y+dy*factor,r}
}
