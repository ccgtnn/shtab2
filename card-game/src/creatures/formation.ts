import {clamp,deathDefaults} from '../animation/death.ts'
import {formationEase} from '../animation/formationEase.ts'
import {positions} from '../scene/layout.ts'
import {reflowStart} from './combat.ts'
import type {field} from './field.ts'

type Slot=ReturnType<typeof field>[number]
type Circle=Pick<Slot,'x'|'y'|'r'>

// Fit a row independently so a loss cannot move the opposite side.
export function fitRow(slots:Circle[],w:number,h:number,arenaHeight:number){
  if(!slots.length)return 1
  const mid=arenaHeight/2
  const reach=Math.max(...slots.map(p=>Math.abs(p.y-mid)+p.r))
  const factor=Math.min(1,Math.max(1,h-12)/(2*reach))
  const margin=Math.min(...slots.map(p=>Math.abs(p.y-mid)-p.r))*factor
  const shift=Math.max(0,Math.min(margin-3,reach*factor+slots[0].r*factor*.73-h/2))
  for(const p of slots){
    p.y=h/2+(p.y-mid)*factor-Math.sign(p.y-mid)*shift
    p.x=w/2+(p.x-w/2)*factor
    p.r*=factor
  }
  return factor
}

// Only the temporary preview slots move. Their identities and profiles stay intact.
export function closeGap(slots:Slot[],dead:number,w:number,h:number,arenaHeight:number){
  const side=dead>=7?1:0
  const row=slots.filter(p=>p.id!==dead&&Number(p.id>=7)===side)
  const targets=positions(w,arenaHeight,row.length,side,false)
  fitRow(targets,w,h,arenaHeight)
  const moves=row.map((p,i)=>({p,x:p.x,y:p.y,r:p.r,scale:p.scale,end:targets[i]}))
  let previous=0
  return (age:number)=>{
    const t=clamp((age-reflowStart)/deathDefaults.reflow)
    if(t===previous)return false
    previous=t
    const {position,size}=formationEase(t,deathDefaults.inertia)
    for(const {p,x,y,r,scale,end} of moves){
      p.x=x+(end.x-x)*position
      p.y=y+(end.y-y)*position
      p.r=r+(end.r-r)*size
      p.scale=r?scale*p.r/r:scale
    }
    return true
  }
}
