import type {Card} from '../domain/cards.ts'
import type {Step} from '../domain/effects/model.ts'
import {releaseArt} from '../domain/gallery.ts'

// The catalog is a possible source only when a card can actually sample it.
export function duelArt(cards:readonly Card[],library:readonly Card[]){
  const required=new Set<string>()
  const pool=new Set(cards)
  let catalog=false
  function scan(step:Step){
    if('if' in step){
      step.then.forEach(scan)
      step.else.forEach(scan)
      return
    }
    if(step.action==='create'&&'token' in step)required.add(step.token.art)
    if(step.action==='draw'&&step.target==='deck'&&step.frozenBonus){
      const bonus=library.find(c=>c.cardId===step.frozenBonus)
      if(bonus)pool.add(bonus)
      else{
        const art=releaseArt(step.frozenBonus)
        if(art)required.add(art)
      }
    }
    const source=step.action==='chooseCard'&&step.mode==='copy'?step.copy:step
    if(!catalog&&source.action==='copyCards'&&source.from==='catalog'){
      catalog=true
      for(const card of library)pool.add(card)
    }
  }
  for(const card of pool){
    required.add(card.art)
    for(const effect of card.recipe?.effects??[])effect.steps.forEach(scan)
    const r=card.kind==='creature'&&card.abilities?.rattle
    if(r&&typeof r==='object'&&r.kind==='summon')required.add(r.card.art)
  }
  return required
}
