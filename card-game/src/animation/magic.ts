import type {Arena,Pulse} from './arena.ts'
import type {Impact} from './presets.ts'
import type {Material} from './material.ts'
import {rim,type Circle} from '../scene/aim.ts'

export const spells={
  bolt:{damage:3,charge:270,dash:85,tail:430},
  tempest:{damage:2,charge:390,dash:60,tail:490},
  judgment:{damage:5,charge:440,dash:65,tail:760},
  spark:{damage:1,charge:0,dash:34,tail:156},
}
export type Strike=keyof typeof spells
export type Spell=Strike|'chain'
export type Cast={kind:Strike,to:number,power:number,params:Impact,material?:Material,wait:number,id:number}

export function sky(b:Circle,kind:Strike,index:number):Circle{
  return {x:b.x+(kind==='tempest'?Math.sin(index*4.1)*b.r*.48:0),
    y:Math.max(1,Math.min(b.y*.24,b.y-2*b.r)),r:b.r}
}

// A cast only acquires targets at launch. The storm reserves its surviving row atomically.
export class Magic{
  pending:Cast[]=[]
  private serial=0
  clear(){
    this.pending=[]
    this.serial=0
  }
  start(arena:Arena,points:Circle[],kind:Strike,to:number,power:number,params:Impact,material?:Material){
    if(arena.paused||arena.closed||!(kind==='tempest'?arena.row(1).length:arena.canTarget(to)))return false
    if(this.pending.some(c=>kind==='tempest'?c.kind===kind:c.kind!=='tempest'&&c.to===to))return false
    this.pending.push({kind,to,power,params:{...params},material,wait:spells[kind].charge,id:--this.serial})
    this.advance(0,arena,points)
    return true
  }
  boundary(dt:number,arena:Arena){
    if(!this.pending.length)return dt
    for(const cast of this.pending)if(cast.wait>0)dt=Math.min(dt,cast.wait)
    for(const h of arena.tracks){
      const left=h.times.release-h.elapsed
      if(left>0)dt=Math.min(dt,left)
    }
    return dt
  }
  advance(dt:number,arena:Arena,points:Circle[]){
    if(!this.pending.length)return
    this.pending=this.pending.filter(c=>{
      const {kind,power,params}=c,area=kind==='tempest',weak=kind==='spark'
      if(arena.closed||(!area&&!arena.shown[c.to]))return false
      c.wait=Math.max(0,c.wait-dt)
      if(c.wait)return true
      const ids=area?arena.row(1):[c.to]
      if(!ids.length)return false
      if(ids.some(id=>arena.busy(id)))return true
      const {dash,damage}=spells[kind]
      const impact={...params,dash,sparks:area||weak?0:params.sparks,
        recoil:weak ? .07:area ? .19:kind==='judgment' ? .51:.36,
        shake:weak?0:area?params.shake/ids.length:params.shake*(kind==='judgment'?2:1)}
      ids.forEach((to,index)=>{
        const source=arena.ownHero
        const origin=area||kind==='judgment'?sky(rim(points[to]),kind,index):rim(points[source])
        const pulse:Pulse={kind:'bolt',index,chain:c.id,origin,damage,neighbors:[],
          storm:{source,power,spell:kind,count:ids.length}}
        arena.pulse(to,pulse,impact,c.material)
      })
      return false
    })
  }
}
