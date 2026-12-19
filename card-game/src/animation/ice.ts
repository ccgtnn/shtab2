import type {Arena} from './arena.ts'
import type {Circle} from '../scene/aim.ts'

export const iceKinds=['shard','stream','snow'] as const
export type IceKind=typeof iceKinds[number]
export const isIce=(kind:string):kind is IceKind=>iceKinds.some(k=>k===kind)
export type IceShot={fx?:import('../domain/actionFx.ts').ActionFx,from:number,to:number,variant:IceKind,power:number,flight:number,elapsed:number}
export const gather=140
export const afterIce=1900
export function icePose(a:Circle,b:Circle,t:number){
  const dx=b.x-a.x,dy=b.y-a.y
  const arc=.115*4*t*(1-t)
  return {x:a.x+dx*t+dy*arc,y:a.y+dy*t-dx*arc}
}

export const shardPreset={variant:'shard',flightMs:300,intensity:76} as const
export const iceBurstMs=430

// The owner decides what contact does to a character.
export class Ice{
  shot?:IceShot
  onLaunch?:(shot:IceShot)=>void
  onContact?:(id:number)=>void
  start(arena:Arena,from:number,to:number,variant:IceKind,power:number,flight:number){
    if(!arena.shown[from]||!arena.canTarget(to)||from===to||!Number.isFinite(flight)||flight<=0)return false
    this.launch(from,to,variant,power,flight)
    return true
  }
  // The arena has already validated friendly and hostile targets before spending mana.
  launch(from:number,to:number,variant:IceKind,power:number,flight:number,fx?:IceShot['fx']){
    this.shot={...(fx?{fx}:{}),from,to,variant,power,flight,elapsed:0}
    this.onLaunch?.(this.shot)
  }
  get flying(){
    const s=this.shot
    return !!s&&s.elapsed<gather+s.flight
  }
  advance(dt:number,arena:Arena,contact=this.onContact,tail=afterIce){
    const s=this.shot
    if(!s||dt<=0||arena.paused)return
    if(!arena.shown[s.to]||arena.closed){this.shot=undefined;return}
    const at=gather+s.flight,old=s.elapsed
    s.elapsed+=dt
    if(old<at&&s.elapsed>=at)contact?.(s.to)
    if(s.elapsed>=at+tail)this.shot=undefined
  }
}
