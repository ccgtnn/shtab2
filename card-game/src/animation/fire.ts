import type {Arena,Hit,Pulse} from './arena.ts'
import type {Impact} from './presets.ts'
import type {Material} from './material.ts'
import {fireTiming,projectile,meteorEntry,type Entry,type FireKind,type Frame} from './firePath.ts'
import {rim,type Circle} from '../scene/aim.ts'

export type Shot={
  id:number,kind:FireKind,to:number,damage:number,power:number,params:Impact,material?:Material,
  side:number,entry?:Entry,rushed?:boolean,charge:number,hit?:Hit,trail:Circle[],head:Circle,age:number,fresh:boolean,
  impact?:{b:Circle,point:Circle,dx:number,dy:number}
}
export type FireCue='start'|'rush'|'contact'|'cancel'
const sampleMs=20

export class Fire{
  shots:Shot[]=[]
  private serial=0
  rushAt=(kind:FireKind):number=>kind==='meteor'?680:243
  onCue?:(shot:Shot,event:FireCue)=>void
  canStart(arena:Arena,to:number,kind:FireKind){
    if(kind==='meteor'&&arena.hero(to))return false
    return arena.canTarget(to)&&!this.shots.some(s=>s.to===to&&!s.hit)
  }
  start(arena:Arena,points:Circle[],kind:FireKind,to:number,power:number,params:Impact,material?:Material,damage=fireTiming[kind].damage){
    if(!this.canStart(arena,to,kind))return false
    const side=points[to].x<=points[arena.ownHero].x?1:-1
    const shot:Shot={kind,to,id:++this.serial,side,power,damage,params:{...params},material,
      charge:0,trail:[],head:rim(points[arena.ownHero]),age:-1,fresh:false}
    this.shots.push(shot)
    this.onCue?.(shot,'start')
    return true
  }
  clear(){
    for(const s of this.shots)this.onCue?.(s,'cancel')
    this.shots=[]
  }
  resize(arena:Arena,points:Circle[],frame:Frame){
    // Only rebuild the history on an actual viewport change, never on row motion.
    for(const s of this.shots){
      if(!s.hit||s.impact)continue
      const scene={own:rim(points[arena.ownHero]),enemy:rim(points[arena.enemyHero]),
        target:rim(points[s.to]),hero:s.to===arena.enemyHero,frame}
      if(s.kind==='meteor')s.entry=meteorEntry(s.side,scene)
      const at=(ms:number)=>projectile(s.kind,s.side,ms/fireTiming[s.kind].flight,scene,s.entry)
      s.head=at(s.hit.elapsed)
      s.trail=s.trail.map((_,i)=>at(i*sampleMs))
    }
  }
  get charging(){return this.shots.some(s=>!s.hit)}
  boundary(dt:number,arena:Arena){
    for(const s of this.shots){
      const timing=fireTiming[s.kind]
      if(!s.hit){
        const left=timing.charge-s.charge
        if(left>0)dt=Math.min(dt,left)
        else for(const h of arena.tracks){
          const wait=h.times.release-h.elapsed
          if(wait>0)dt=Math.min(dt,wait)
        }
      }else if(!s.impact){
        // A fixed game-time history, independent of display FPS.
        const rush=this.rushAt(s.kind)-timing.charge-s.hit.elapsed
        if(rush>0)dt=Math.min(dt,rush)
        const next=s.trail.length*sampleMs-s.hit.elapsed
        if(next>0)dt=Math.min(dt,next)
      }
    }
    return dt
  }
  advance(dt:number,arena:Arena,points:Circle[],frame:Frame){
    if(!this.shots.length)return
    this.shots=this.shots.filter(s=>{
      const {kind,to,side}=s, timing=fireTiming[kind]
      if(s.impact){
        s.age+=dt
        return s.age<timing.tail
      }
      const b=rim(points[to])
      const scene={own:rim(points[arena.ownHero]),enemy:rim(points[arena.enemyHero]),target:b,
        hero:to===arena.enemyHero,frame}
      if(!s.hit){
        if(arena.closed||!arena.shown[to]){
          this.onCue?.(s,'cancel')
          return false
        }
        s.charge=Math.min(timing.charge,s.charge+dt)
        if(s.charge<timing.charge||arena.busy(to))return true
        if(kind==='meteor')s.entry=meteorEntry(side,scene)
        s.head=projectile(kind,side,0,scene,s.entry)
        const pulse:Pulse={kind:'fire',chain:s.id,index:0,origin:s.head,damage:s.damage,neighbors:[]}
        const heavy=kind==='meteor'
        const params={...s.params,dash:timing.flight,stop:heavy?76:36,recoil:heavy ? .56:.34,
          shake:heavy?18:7,sparks:0}
        s.hit=arena.pulse(to,pulse,params,s.material)
        if(!s.hit){this.onCue?.(s,'cancel');return false}
        s.trail.push(s.head)
        return true
      }
      const elapsed=s.hit.elapsed
      const rush=this.rushAt(kind)-timing.charge
      if(!s.rushed&&elapsed>=rush){
        s.rushed=true
        this.onCue?.(s,'rush')
      }
      s.head=projectile(kind,side,elapsed/timing.flight,scene,s.entry)
      if(elapsed>=s.trail.length*sampleMs)s.trail.push(s.head)
      if(elapsed>=timing.flight){
        const {x,y,r}=s.head
        const d=Math.hypot(b.x-x,b.y-y)||1,dx=(b.x-x)/d,dy=(b.y-y)/d
        s.hit.pulse!.origin=s.head
        s.impact={b,dx,dy,point:{x:x+dx*r,y:y+dy*r,r}}
        s.age=0
        s.fresh=true
        this.onCue?.(s,'contact')
      }
      return true
    })
  }
}
