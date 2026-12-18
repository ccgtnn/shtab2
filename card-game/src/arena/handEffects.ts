import {hasSurvivor} from '../domain/effects/filters.ts'
import type {Card,Creature,Hand} from '../domain/cards.ts'
import type {Match} from './match.ts'
import {unitArt} from './strike.ts'
import {candidate} from './targets.ts'

// Sandbox rows also contain units without a collectible definition.
export function printedCreature(a:Match['arena'],id:number):Creature{
  return a.card(id)??{kind:'creature',name:'Учебное существо',description:'',art:unitArt(a,id),
    attack:a.basePower(id),health:a.baseHP[id],cost:1}
}

export function bindPrices(g:Match,hand:Hand){
  hand.adjustment=(card:Card)=>{
    const price=card.recipe?.effects[0]?.price
    const own=g.hand===hand
    const delta=(own?g.plays.adjustment(g,card):0)+g.schoolPrices.adjustment(own?g.arena.ownHero:g.arena.enemyHero,card)
    if(!price)return delta
    const a=g.arena
    const board=[a.ownHero,a.enemyHero,...a.row(0),...a.row(1)].map(id=>candidate(g,id))
    return delta+(hasSurvivor(price.test,board,g.hand===hand)?price.delta:0)
  }
}

type Owner=Pick<Match,'hand'|'opposingHand'|'history'>
export function returnCard(g:Owner,ally:boolean,card:Creature,delta=0){
  const hand=ally?g.hand:g.opposingHand
  const added=hand.add(card,delta)
  g.history.step(card.name+(added?' · возврат в руку · мана '+hand.cost(hand.cards.at(-1)!.card):' · рука заполнена'))
  return Number(added)
}

export function withdraw(g:Match,id:number,delta:number,rows:number[][]){
  const a=g.arena,ally=a.friendly(id)
  const row=rows[ally?0:1],index=row.indexOf(id)
  if(index<0||!a.shown[id])return 0
  const owner=a.unitOwner(id),card=printedCreature(a,id)
  if(!a.withdraw(id))return 0
  // The cast snapshot feeds Aftermath. A returned unit must never count as fallen.
  row.splice(index,1)
  g.states.remove(id)
  g.justSummoned.delete(id)
  g.rowChanged()
  return returnCard(g,owner===a.ownHero,delta?card:{...card},delta)
}
