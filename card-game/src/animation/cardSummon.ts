import type {SummonProfile} from '../domain/summon.ts'
import {contactTime,type Variant} from './summon.ts'

export function summonPlan({visual,sound}:SummonProfile={}){
  const variant:Variant=visual&&visual!=='off'?visual:'A'
  return {variant,duration:variant==='G'?820:['A','B','C'].includes(variant)?620:1140,
    sound:sound??visual??'off',hidden:visual==='off'}
}
export type Plan=ReturnType<typeof summonPlan>
export function cues({variant,duration,sound}:Plan,before:number,now:number){
  const events:(Variant|'ignite'|'strike'|'impact')[]=[]
  if(sound==='off'||now<=before)return events
  const crossed=(at:number)=>before<at&&now>=at
  if(before===0)events.push(sound)
  if(sound==='M'&&crossed(.32*duration))events.push('strike')
  if(sound==='F'&&crossed(.29*duration))events.push('ignite')
  if(crossed(contactTime({variant,duration})))events.push('impact')
  return events
}

// A drop onto the summoned slot is a single entrance, never a second portrait.
export function unitDrop(step?:import('../domain/playFx.ts').PlayStep){
  return step?.motion==='drop'&&(step.to==='unit'||(!step.from&&!step.to))
}
export function entrancePlan(card:import('../domain/cards.ts').Card){
  const profile=card.profile
  const first=profile?.playFx?.[0]
  if(card.kind==='creature'&&first&&unitDrop(first)&&!profile?.summon?.visual){
    return {...summonPlan({visual:'G',sound:profile?.summon?.sound??'off'}),duration:profile.motion?.summonMs??first.ms}
  }
  const plan=summonPlan(profile?.summon)
  return {...plan,duration:profile?.motion?.summonMs??plan.duration}
}
