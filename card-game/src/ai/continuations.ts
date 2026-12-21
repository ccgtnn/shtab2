import type {Match} from '../arena/match.ts'
import {accepts,candidate,eligible,spellEligible} from '../arena/targets.ts'
import {matches,selectedStep} from '../domain/effects/filters.ts'

// Branch ordering only. Damage and victory must still be resolved by the simulator.
export function pressure(g:Match){
  const a=g.arena
  let damage=0
  for(const id of [...a.row(0),a.ownHero]){
    if(!g.canAttack(id)||!accepts(g,'attack',a.enemyHero,id))continue
    damage+=a.power(id)*(id===a.ownHero?1:g.attacks.remaining(id,a.effective(id)))
  }
  return damage-a.shown[a.enemyHero]-(g.states.get(a.enemyHero).armor??0)
}

// Keep setups that make an existing enemy a new target of an affordable follow-up.
export function opportunity(before:Match,after:Match){
  const previous=before.arena.row(1)
  const enemies=after.arena.row(1).filter(id=>previous.includes(id))
  if(!enemies.length)return 0
  let best=0
  for(const {card,id} of after.hand.cards){
    const s=selectedStep(card.recipe)
    if(!s||!('action' in s))continue
    const filter=s.action==='destroy'&&s.target==='allOthers'?s.filter:undefined
    if(!filter&&s.action!=='hunt'&&!('filter' in s&&s.filter))continue
    if(after.reason(id))continue
    function applies(g:Match,target:number){
      if(filter)return !g.states.get(target).barrier&&matches(filter,candidate(g,target))
      return (card.kind==='spell'?spellEligible:eligible)(g,target,card.recipe)
    }
    for(const target of enemies){
      if(!applies(after,target)||applies(before,target))continue
      const threat=before.arena.power(target)+before.arena.shown[target]
      best=Math.max(best,threat)
    }
  }
  return best
}
