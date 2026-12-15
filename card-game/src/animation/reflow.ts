import { positions, heroes } from '../scene/layout.ts'
import type { Circle } from '../scene/aim.ts'
import type { Arena } from './arena.ts'

type Move={id:number,start:Circle,end:Circle}
type Shift={moves:Move[],elapsed:number,duration:number,inertia:number}
export class Formation{
  points:Circle[]=[]
  private shifts=new Map<0|1,Shift>()
  get moving(){return this.shifts.size>0}
  constructor(arena:Arena){
    this.arena=arena
  }
  private arena:Arena
  private w=0
  private h=0
  private portrait=false
  reset(w:number,h:number,portrait=w<h){
    this.portrait=portrait
    this.shifts.clear()
    this.w=w
    this.h=h
    const n=this.arena.count
    this.points=[...positions(w,h,n,0,portrait),...positions(w,h,n,1,portrait),...heroes(w,h)]
    for(const side of [0,1] as const){
      const ids=this.arena.row(side)
      const slots=positions(w,h,ids.length,side,this.portrait)
      ids.forEach((id,i)=>this.points[id]=slots[i])
    }
  }
  move(side:0|1,duration:number,inertia:number){
    const ids=this.arena.row(side)
    const slots=positions(this.w,this.h,ids.length,side,this.portrait)
    const moves=ids.map((id,i)=>({id,start:this.points[id],end:slots[i]}))
    this.shifts.set(side,{moves,elapsed:0,duration,inertia})
  }
  advance(dt:number){
    for(const [side,s] of this.shifts){
      s.elapsed+=dt
      const t=Math.min(1,s.elapsed/s.duration)
      // Smoothstep plus a small late overshoot, zero velocity at either end.
      const ease=t*t*(3-2*t)
      const u=ease+s.inertia/100*10*t**4*(1-t)**2
      for(const {id,start:a,end:b} of s.moves){
        this.points[id]=t===1?b:{
          x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,r:a.r+(b.r-a.r)*ease,
        }
      }
      if(t===1)this.shifts.delete(side)
    }
  }
}
