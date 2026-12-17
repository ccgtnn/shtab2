import {deathDefaults} from '../animation/death.ts'
import {Reaction} from '../animation/reaction.ts'
import type {Settings} from './settings.ts'

export const showsRebirth=(s:Settings)=>s.reaction==='lethal'&&s.rebirth&&s.silence==='off'
export const isStrike=(reaction:Settings['reaction'])=>['lethal','damage','absorb','break','pierce'].includes(reaction)

export function combatPlan(s:Settings,now:number,onField=false){
  const returns=showsRebirth(s)
  const shift=onField&&s.reaction==='lethal'&&!returns
  const track=new Reaction(returns?returnPause+returnDuration:shift?deathDefaults.reflow+400:0)
  // Healing needs a wound even when the saved portrait starts at full health.
  const hp=s.reaction==='heal'&&s.hp>=s.maxHP?Math.max(1,s.maxHP-s.amount):s.hp
  // This preview owns its temporary stats. Shared hero damage stays nonlethal.
  if(s.reaction==='lethal'){
    const health=Math.max(1,hp)
    track.start({...s,hp:health,reaction:'damage',amount:health+s.armor},now)
    track.plan!.after.hp=0
  }else track.start({...s,hp,reaction:s.reaction},now)
  const {before,after}=track.plan!
  return {track,returns,before:{...s,...before},after:{...s,...after}}
}

// Reaction age is already speed-adjusted, in milliseconds since contact.
const deathStart=320
export const reflowStart=deathStart+deathDefaults.duration
export function deathProgress(age:number){
  return Math.min(1,(age-deathStart)/deathDefaults.duration)
}

// For visual review only, keep the slot and restore the original preview stats.
const returnPause=110,returnDuration=1180
export function returnProgress(age:number){
  return Math.min(1,Math.max(0,(age-reflowStart-returnPause)/returnDuration))
}
