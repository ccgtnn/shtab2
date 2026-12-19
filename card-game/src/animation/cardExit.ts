import type {CardExit} from '../domain/cardExit.ts'
import type {Box} from './handLayout.ts'
import {smooth,type Variant} from './summon.ts'

export type Origin=Box & {angle?:number}
export type Destination={x:number,y:number}
export const exitMs=420

// End the rectangular layer as the portrait emerges. Never extend the arrival clock.
export function exitDuration(variant:Variant,ms:number){
  const portion={A:.44,B:.44,C:.48,D:.26,E:.26,F:.48,G:.25,M:.26}
  return ms*portion[variant]
}

export function exitPose(mode:CardExit,from:Origin,to:Destination,progress:number){
  const t=Math.max(0,Math.min(1,progress))
  const travel=1-(1-t)**3,fade=smooth((t-.16)/.84)
  const lift=Math.sin(Math.PI*t)
  const scale=1+.055*lift-(mode==='fold'?.92:mode==='fade'?.24:.13)*fade
  return {
    x:from.x+(to.x-from.x)*travel,y:from.y+(to.y-from.y)*travel,
    angle:(from.angle??0)*(1-travel),alpha:mode==='off'?0:1-fade,
    width:from.width*scale*(mode==='fold'?1-.93*smooth(t/.8):1),height:from.height*scale,
    edge:1-smooth((t-.12)/.79)
  }
}

export function holdTime(card:import('../domain/cards.ts').Card){
  return card.profile?.cardExit==='off'?0:card.profile?.motion?.holdMs??0
}
// Stretch only the card phase. Keep contact, bounce and sound in the original phase coordinates.
export function nextElapsed(a:import('./summon.ts').Arrival,dt:number){
  const card=a.unit.card,ms=card.profile?.motion?.leaveMs
  if(!ms||card.profile?.cardExit==='off')return a.elapsed+dt
  const edge=exitDuration(a.variant,a.duration)
  if(a.elapsed>=edge||a.elapsed+dt<=0)return a.elapsed+dt
  const real=Math.max(0,a.elapsed)*ms/edge+dt+Math.min(0,a.elapsed)
  return real<ms?real*edge/ms:edge+real-ms
}
