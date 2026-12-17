import type {Arena} from './arena.ts'
import type {Circle,Point} from '../scene/aim.ts'
import {afterIce} from './ice.ts'

export const frostTail=780
export type School='wave'|'blizzard'|'volley'
export const isFrost=(kind:string):kind is School=>kind==='wave'||kind==='blizzard'||kind==='volley'
export function defaults(variant:School){
  return {format:'voidbreakers.frost.v1' as const,variant,flightMs:{wave:840,blizzard:1320,volley:760}[variant],
    intensity:100,density:100,volume:72,fresh:true}
}
export type Profile=ReturnType<typeof defaults>
export type Cast=Profile & {from:number|Circle,targets:number[],elapsed:number}
export function fan(a:Point,b:Point,i:number,n:number,t:number){
  const lane=n===1?0:2*i/(n-1)-1
  const lift=4*t*(1-t),h=Math.abs(b.y-a.y)
  return {x:a.x+(b.x-a.x)*t+lane*lift*Math.min(h*.46,Math.abs(b.x-a.x)*.43),
    y:a.y+(b.y-a.y)*t-lift*h*(.22-.41*Math.abs(lane))}
}

export class Frost{
  cast?:Cast
  cue?:(cast:Cast,key:'cast'|'hit')=>void
  reset(){this.cast=undefined}
  start(arena:Arena,s:Profile,source?:number|Circle){
    const own=arena.row(0),targets=arena.row(1)
    if(arena.paused||arena.closed||!targets.length)return false
    this.cast={...s,from:source??own[Math.floor(own.length/2)]??arena.ownHero,targets,elapsed:0}
    this.cue?.(this.cast,'cast')
    return true
  }
  advance(dt:number,arena:Arena){
    const s=this.cast
    if(!s||arena.paused||dt<=0)return
    if(arena.closed)return this.reset()
    if(s.elapsed<s.flightMs&&s.targets.some(id=>!arena.shown[id]))s.targets=s.targets.filter(id=>arena.shown[id])
    if(!s.targets.length)return this.reset()
    const old=s.elapsed
    s.elapsed+=dt
    if(old<s.flightMs&&s.elapsed>=s.flightMs)this.cue?.(s,'hit')
    if(s.elapsed>=s.flightMs+afterIce)this.reset()
  }
}
