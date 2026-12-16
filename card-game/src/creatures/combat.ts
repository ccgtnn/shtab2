import {Reaction} from '../animation/reaction.ts'
import type {Settings} from './settings.ts'

export function combatPlan(s:Settings,now:number){
  const track=new Reaction()
  // Healing needs a wound even when the saved portrait starts at full health.
  const hp=s.reaction==='heal'&&s.hp>=s.maxHP?Math.max(1,s.maxHP-s.amount):s.hp
  track.start({...s,hp},now)
  const {before,after}=track.plan!
  return {track,before:{...s,...before},after:{...s,...after}}
}
