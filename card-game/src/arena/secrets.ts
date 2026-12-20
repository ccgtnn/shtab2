import {markerCapacity} from '../domain/markerLimits.ts'
import type {PlayedCard} from '../domain/effects/cardCopy.ts'
import type {Card} from '../domain/cards.ts'
import type {Match} from './match.ts'

export function secretStep(card:Card){
  const step=card.recipe?.effects[0]?.steps[0]
  return card.kind==='spell'&&step&&'action' in step&&step.action==='secret'?step:undefined
}

// Hero IDs survive seat changes. Keep the original history entry until reveal.
export class Secrets {
  private active:{entry:PlayedCard,threshold:number}[]=[]
  clear(){this.active.length=0}
  count(owner:number){return this.active.filter(s=>s.entry.owner===owner).length}
  reason(owner:number,card:Card){
    if(this.count(owner)>=markerCapacity)return 'У героя уже пять секретов'
    if(this.active.some(({entry})=>entry.owner===owner&&
      (entry.card.cardId??entry.card.name)===(card.cardId??card.name)))return 'Этот секрет уже активен'
  }
  arm(entry:PlayedCard){
    const step=secretStep(entry.card)
    if(!step)return
    entry.hidden=true
    this.active.push({entry,threshold:step.threshold})
  }
  trigger(g:Match,owner:number,hp:number){
    if(hp<=0)return
    const index=this.active.findIndex(s=>s.entry.owner===owner&&hp<=s.threshold)
    if(index<0)return
    const [{entry}]=this.active.splice(index,1)
    delete entry.hidden
    g.states.grant(owner,{damageGuard:true})
    // Keep both layers and their sounds private until the secret is revealed.
    const fx=secretStep(entry.card)?.fx
    if(fx)g.arena.onAbility?.(fx,owner,owner)
    g.history.step(entry.card.name+' · герой защищён от урона до конца хода')
  }
}
