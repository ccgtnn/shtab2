import type {DeathFx} from '../domain/combatFx.ts'
import type {Style} from './reaction.ts'
import type {Pulse} from './arena.ts'
import {clamp} from './death.ts'

export type FatalEffect='fire'|'ice'|'storm'|'poison'
export function fatalEffect(override:DeathFx['visual'],fallback:Style,poisoned:boolean,
  pulse?:Pulse):FatalEffect|undefined{
  if(override!==undefined||fallback!=='A')return
  if(poisoned)return 'poison'
  if(pulse?.frost)return 'ice'
  if(pulse?.kind==='fire')return 'fire'
  // Generic damage also uses spark. Chained lightning has no named storm spell.
  if(pulse?.kind==='bolt'&&pulse.storm&&pulse.storm.spell!=='spark')return 'storm'
}

// Coordinates in portrait space. The front sweeps past both edges of the texture.
export function front(x:number,t:number,poison:boolean){
  const edge=250-500*t+10*Math.sin(.07*x+7*t)+6*Math.sin(.15*x-11*t)
  return poison?-edge:edge
}
export function ember(i:number,t:number,poison:boolean){
  const seed=(i*17%29)/29
  const start=.12+seed*.53
  const u=clamp((t-start)/.34)
  const x=Math.cos(i*2.4)*118
  const y=front(x,start,poison)
  return {x:x+Math.sin(i+5*u)*17*u,y:y+(poison?145*u*u:-153*u),
    alpha:4*u*(1-u),r:4+i%5}
}
