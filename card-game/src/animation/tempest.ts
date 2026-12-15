import type {Point,Circle} from '../scene/aim.ts'
import {clamp} from './death.ts'

export type Channel={a:Point,b:Point,span:number,strength:number}
export function clearance(a:Point,b:Point,hero:Circle){
  const x=b.x-a.x,y=b.y-a.y
  const k=clamp(((hero.x-a.x)*x+(hero.y-a.y)*y)/(x*x+y*y||1))
  return Math.hypot(a.x+x*k-hero.x,a.y+y*k-hero.y)-hero.r
}

// Keep the entire streak quad outside the portrait, including its diffuse halo.
export function network(hero:Circle,targets:Circle[],seed:number){
  const parts:Channel[]=[]
  const margin=Math.max(2,hero.r*.16)
  const add=(a:Point,b:Point,span:number,strength:number)=>{
    const room=clearance(a,b,hero)-margin
    span=Math.min(span,2*room,Math.hypot(b.x-a.x,b.y-a.y)*.94)
    if(span>0)parts.push({a,b,span,strength})
  }
  const R=hero.r+margin,x=hero.x,y=hero.y
  if(!targets.length){
    // In-cloud arcs never cross the hero, even on a narrow field.
    for(const side of [-1,1]){
      const a={x:x+side*R*1.38,y:y*.7}
      const b={x:x+side*x*.88,y:y*(1.05+.27*Math.cos(seed+side))}
      add(a,b,R*.68,.82)
      add(b,{x:x+side*x*.58,y:y*1.67},R*.33,.45)
    }
    return parts
  }
  const groups=targets.length>=5?3:2
  for(let i=0;i<groups;i++){
    const side=i===0?-1:1
    const row=targets.length===1?targets:targets.slice(Math.floor(i*targets.length/groups),Math.floor((i+1)*targets.length/groups))
    const center=(row[0].x+row[row.length-1].x)/2
    const d=Math.min(x*.83,Math.max(R*1.5,Math.abs(center-x)))
    const root={x:x+side*d,y:y*(.41+.2*Math.sin(seed+i))}
    const joint={x:x+side*Math.max(R*1.37,d*.81),y:y+R*1.27}
    add(root,joint,R*1.42,1)
    for(const [j,b] of row.entries()){
      const end={x:b.x,y:Math.max(y+R*1.2,b.y-b.r*.23)}
      const fork={x:joint.x*.48+end.x*.52+b.r*.14*Math.cos(seed+j),
        y:Math.max(y+R*1.23,joint.y*.55+end.y*.45)}
      add(joint,fork,R*.86,.94)
      add(fork,end,R*.5,.82)
      const tip={x:end.x+Math.sin(seed+3*j+i)*b.r*.86,y:end.y+b.r*.22}
      add(fork,tip,R*.24,.52)
    }
  }
  return parts
}

export function surge(age:number,fresh=false){
  const first=fresh?1:(1-clamp((age-28)/85))**2
  const second=.48*(1-clamp(Math.abs(age-140)/52))**2
  return Math.max(first,second)
}
