import type {Match} from '../arena/match.ts'
import {candidate} from '../arena/targets.ts'
import {spellDamage} from '../domain/spellCards.ts'
import {selectedStep} from '../domain/effects/filters.ts'
import {actions} from './simulator.ts'
import {threat} from './spellRisk.ts'

export const tacticalFields=['self.swings','self.readyDamage','self.faceDamage','self.spellPower','other.spellPower',
  'hand.bestBurn','hand.sweeps','hand.draw','hand.boost','hand.removal','hand.guards','hand.charge']

// Count each playable instance once, even when several targets or slots are legal.
// Damage is a single-card estimate. The planner verifies combinations separately.
export function tacticalInputs(g:Match){
  const a=g.arena,hero=candidate(g,a.enemyHero),bonus=g.spellPower
  const enemyBonus=a.row(1).reduce((n,id)=>n+(g.states.get(id).spellPower??0),0)
  const attackers=new Set<number>(),ready=new Set<number>(),cards=new Set<number>(),face=new Set<number>()
  for(const m of actions(g)){
    if(m.kind==='power')continue
    if(m.kind==='attack'){
      ready.add(m.id)
      if(m.to===a.enemyHero)attackers.add(m.id)
    }
    else cards.add(m.id)
    if(m.kind==='cast'&&(m.to===a.enemyHero||m.to<0))face.add(m.id)
  }
  let swings=0,damage=0,direct=0
  for(const id of ready){
    const hits=id===a.ownHero?1:g.attacks.remaining(id,a.effective(id))
    swings+=hits
    damage+=hits*a.power(id)
    if(attackers.has(id))direct+=hits*a.power(id)
  }
  let best=0,sweeps=0,draw=0,boost=0,removal=0,guards=0,charge=0
  for(const {id,card} of g.hand.cards){
    if(!cards.has(id))continue
    if(card.kind==='creature'){
      if(card.abilities?.taunt)guards++
      if(card.abilities?.charge)charge+=card.attack
    }
    const step=selectedStep(card.recipe)
    if(card.kind==='spell'){
      const hit=step?threat(step,hero,bonus):undefined
      if(hit?.sweep||!step&&card.spell==='tempest')sweeps++
      if(face.has(id)&&!g.states.protectedHeroes.has(a.enemyHero)){
        const amount=step?hit?.face:card.spell==='tempest'?0:spellDamage(card.spell,bonus,card.damage)
        best=Math.max(best,amount??0)
      }
    }
    if(!step||!('action' in step))continue
    const ops=step.action==='sequence'?step.steps.map(s=>s.op):[]
    if(step.action==='draw'||step.action==='markDraw'||ops.includes('draw'))draw++
    if(['groupStats','setAttack','buffUnit','grantShield','restoreShield','attack'].includes(step.action)||ops.includes('attack')||ops.includes('shield'))boost++
    if(['destroy','destroySpawn','destroyShuffle','control','hunt'].includes(step.action))removal++
  }
  return [swings/15,damage/30,direct/30,bonus/5,enemyBonus/5,best/10,sweeps/10,draw/10,
    boost/10,removal/10,guards/10,charge/30]
}
