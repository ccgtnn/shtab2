import {formationEase} from './formationEase.ts'
import { positions, heroes, layoutDefaults, type Layout } from '../scene/layout.ts'
import type { Circle } from '../scene/aim.ts'
import type { Arena } from './arena.ts'

type Move={id:number,start:Circle,end:Circle}
type Shift={moves:Move[],elapsed:number,duration:number,inertia:number}
export class Formation{
  points:Circle[]=[]
  private gap=-1
  private shifts=new Map<0|1|2,Shift>()
  private layout=layoutDefaults
  private from=this.layout
  stats=this.layout.stats
  health=this.layout.health
  get moving(){return this.shifts.size>0}
  cancelMotion(){
    this.shifts.clear()
    this.gap=-1
  }
  private customRow?:(n:number,side:0|1)=>Circle[]
  constructor(arena:Arena,customRow?:(n:number,side:0|1)=>Circle[]){
    this.customRow=customRow
    this.arena=arena
  }
  private arena:Arena
  private w=0
  private h=0
  height=0
  private fromHeight=0
  private portrait=false
  reset(w:number,h:number,portrait=w<h,layout=this.layout){
    this.layout=layout
    this.stats=layout.stats
    this.health=layout.health
    this.portrait=portrait
    this.cancelMotion()
    this.w=w
    this.height=this.h=h
    const n=this.arena.count
    this.points=[...positions(w,h,n,0,portrait,layout),...positions(w,h,n,1,portrait,layout),...heroes(w,h,layout)]
    // Retain a pose for dead summons still referenced by a hit or sprite.
    while(this.points.length<this.arena.shown.length)this.points.push(this.points[this.arena.ownHero])
    for(const side of [0,1] as const){
      const ids=this.arena.row(side)
      const slots=positions(w,h,ids.length,side,this.portrait,this.layout)
      ids.forEach((id,i)=>this.points[id]=slots[i])
    }
  }
  setHeight(h:number,duration:number,portrait=this.portrait){
    if(this.h===h&&this.portrait===portrait)return
    this.portrait=portrait
    this.h=h
    this.transition(this.layout,duration)
  }
  setLayout(layout:Layout){
    this.transition(layout,150)
    if(this.arena.paused)this.advance(150)
  }
  private transition(layout:Layout,duration:number){
    this.fromHeight=this.height
    this.from={...this.layout,stats:this.stats,health:this.health}
    this.layout=layout
    this.move(0,duration,0)
    this.move(1,duration,0)
    const moves=heroes(this.w,this.h,layout).map((end,i)=>{
      const id=this.arena.enemyHero+i
      return {id,start:this.points[id],end}
    })
    this.shifts.set(2,{moves,elapsed:0,duration,inertia:0})
  }
  expanded(){
    const n=this.arena.row(0).length
    return n<7?this.customRow?.(n+1,0)??positions(this.w,this.height,n+1,0,this.portrait,this.layout):[]
  }
  preview(slot:number){
    if(this.gap===slot)return
    this.gap=slot
    this.move(0,160,0)
  }
  move(side:0|1,duration:number,inertia:number){
    const ids=this.arena.row(side)
    const gap=side===0?this.gap:-1
    const n=ids.length+(gap>=0?1:0)
    const slots=this.customRow?this.customRow(n,side).slice():positions(this.w,this.h,n,side,this.portrait,this.layout)
    if(gap>=0)slots.splice(gap,1)
    const moves=ids.map((id,i)=>({id,start:this.points[id],end:slots[i]}))
    this.shifts.set(side,{moves,elapsed:0,duration,inertia})
  }
  advance(dt:number){
    for(const [side,s] of this.shifts){
      s.elapsed+=dt
      const t=Math.min(1,s.elapsed/s.duration)
      const {size:ease,position:u}=formationEase(t,s.inertia)
      if(side===2){
        this.height=t===1?this.h:this.fromHeight+(this.h-this.fromHeight)*ease
        this.stats=this.from.stats+(this.layout.stats-this.from.stats)*ease
        this.health=this.from.health+(this.layout.health-this.from.health)*ease
      }
      for(const {id,start:a,end:b} of s.moves){
        this.points[id]=t===1?b:{
          x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,r:a.r+(b.r-a.r)*ease,
        }
      }
      if(t===1)this.shifts.delete(side)
    }
  }
}
