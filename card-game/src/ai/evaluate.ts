import type {Match} from '../arena/match.ts'
import {resources} from './future.ts'

export const win=100000
// Values are in approximate points of hero damage. Immediate threats weigh
// more than the same attack on a frozen minion.
export function evaluate(g:Match){
  const a=g.arena
  if(a.finished)return !a.shown[a.ownHero]?(!a.shown[a.enemyHero]?0:-win):win
  function value(side:0|1){
    const hero=side?a.enemyHero:a.ownHero
    const p=side?g.duel!.rival:g.duel!.active
    const life=a.shown[hero]+(g.states.get(hero).armor??0)
    const gear=g.gear.slot(p.seat)
    let score=life+Math.min(life,10)*.55+p.hand.cards.length*1.25
    score+=resources(g,hero,p.maximum)
    if(gear)score+=gear.weapon.attack*(.5+.55*gear.remaining)
    for(const id of a.row(side)){
      const s=a.effective(id)
      // Simulated attacks already score their damage. Only lasting attack remains on board.
      const attack=a.power(id,'afterTurn')
      const temporary=s.deltas?.reduce((sum,d)=>sum+(d.duration==='turn'?d.health:0),0)??0
      const health=temporary>0?Math.min(a.shown[id],Math.max(1,a.maxHealth(id)-temporary)):a.shown[id]
      const power=attack*(s.windfury?1.7:1)
      if(s.skipAttack&&!s.freeze)score-=attack*.8
      score+=power*(s.freeze ? .65 : 1.45)+health*.78+(s.armor??0)*.7+
        (s.divine?2:0)+(s.taunt?1:0)+(s.poison?2:0)+(s.rebirth?2:0)+(s.lifesteal?1:0)
    }
    return score
  }
  return value(0)-value(1)+g.secrets.count(a.ownHero)*2+g.hand.mana*.04
}
