import {clamp} from './death.ts'
import type {Circle} from '../scene/aim.ts'

export type FireKind='fireball'|'meteor'
export type Frame={width:number,height:number}
export type Entry={x:number,direct:boolean}
export type Scene={own:Circle,enemy:Circle,target:Circle,hero:boolean,frame:Frame}
export const fireTiming={
  fireball:{charge:220,flight:310,tail:680,damage:3},
  meteor:{charge:300,flight:620,tail:1100,damage:6},
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t))

// Use the nearer clear lane on wide boards, instead of skating horizontally
// across the entire row. Freeze the entry lane when the cast actually launches.
export function meteorEntry(side:number,{frame,enemy,target:b,hero}:Scene):Entry{
  const w=frame.width,h=frame.height
  const safe=enemy.r+Math.min(w*.086,h*.092,59)+7
  const room=side*(enemy.x-b.x)-safe
  const direct=room>Math.max(h*.24,2.7*b.r)
  const x=direct?b.x+side*Math.min(room,h*.39):
    enemy.x+side*Math.min(.421*w,Math.max(1.65*safe,h*.43))
  return {x:x/w,direct:direct||hero}
}

export function projectile(kind:FireKind,side:number,t:number,scene:Scene,entry?:Entry):Circle{
  const {own,enemy,target:b,hero,frame:{width:w,height:h}}=scene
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
  const size=Math.min(b.r*(hero ? .7:1.02),w*.086,h*.092,59)
  const r=size*(.32+.68*p),gap=b.r+size
  const lane=entry??meteorEntry(side,scene)
  const startX=w*lane.x,startY=-size*.35
  if(lane.direct){
    const dx=startX-b.x,dy=startY-b.y
    const factor=mix(1,gap/Math.hypot(dx,dy),p)
    return {x:b.x+dx*factor,y:b.y+dy*factor,r}
  }
  // The clearance envelope grows with the rock. Drop beneath the unrelated
  // hero before entering its column, then keep descending towards the rim.
  const safe=enemy.r+size+4
  const floor=enemy.y+safe
  const ny=Math.max(-.66,Math.min(.65,(floor-b.y)/gap))
  const endY=b.y+gap*ny
  const endX=b.x+side*gap*Math.sqrt(1-ny*ny)
  const x=mix(startX,endX,p)
  const reach=clamp((Math.abs(startX-enemy.x)-safe)/Math.max(1,Math.abs(startX-endX)))
  const drop=1-(1-clamp(p/Math.max(.01,reach)))**1.6
  const base=floor-.68*size
  const y=mix(startY,base,drop)+(endY-base)*p
  return {x,y,r}
}
