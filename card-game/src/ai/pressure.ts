import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'

// The opponent is active here. Count only surviving threats after predicted
// trades. This is a positional incentive, never a proof of a forced win.
export function pressure(g:Match){
  const a=g.arena,target=a.ownHero
  const defense=g.states.get(target)
  if(defense.barrier||defense.damageGuard||defense.cloak||defense.divine)return 0
  let life=a.shown[target]+(defense.armor??0)
  const power=heroPower(g.powerFaction)
  if(power&&!g.player?.powerUsed&&g.hand.mana>=powerCost){
    if(power.kind==='armor')life+=power.amount
    if(power.kind==='heal')life+=a.availableHealing(target,power.amount)
  }
  if(life>12||a.row(0).some(id=>g.states.get(id).taunt))return 0
  let reach=0
  for(const id of a.row(1)){
    const s=a.effective(id)
    if(!s.freeze)reach+=a.power(id)*(s.windfury?2:1)
  }
  // Smooth the transition into a one-turn clock. Overkill adds no value.
  return Math.min(6,13-life,reach,Math.max(0,reach-life+3)*2)
}
