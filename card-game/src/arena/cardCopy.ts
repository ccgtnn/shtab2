import {belongs} from '../domain/effects/factionFilter.ts'
import type {Card} from '../domain/cards.ts'
import {copyMatches,type CopyCards} from '../domain/effects/cardCopy.ts'
import type {Match} from './match.ts'

type Context=Pick<Match,'hand'|'opposingHand'|'arena'|'library'|'factionFor'|'played'|'deckFor'|'random'|'history'>

// Source positions, not card IDs, determine uniqueness. Never shuffle the actual deck.
export function copyPool(g:Context,s:CopyCards,ally:boolean,exclude?:{hand?:number,unit?:number}){
  const own=ally===(s.side==='ally')
  const owner=own?g.arena.ownHero:g.arena.enemyHero
  const cards=s.from==='catalog'?g.library:s.from==='history'?g.played.filter(x=>x.owner===owner&&(!x.hidden||s.side==='ally')&&(exclude?.unit===undefined||x.unit!==exclude.unit)).reverse().map(x=>x.card):
    s.from==='deck'?g.deckFor(own):(own?g.hand:g.opposingHand).cards.filter(x=>!own||x.id!==exclude?.hand).map(x=>x.card)
  const home=s.faction?g.factionFor(ally):'neutral'
  return cards.filter(c=>copyMatches(s,c)&&(!s.faction||belongs(c,s.faction,home)))
}

export function resolvedCopy(g:Context,s:CopyCards,ally:boolean,unit?:number){
  const b=s.bonus
  if(!b)return s
  const owner=ally?g.arena.ownHero:g.arena.enemyHero,home=g.factionFor(ally)
  const n=g.played.filter(x=>x.owner===owner&&(unit===undefined||unit!==x.unit)&&belongs(x.card,b.faction,home)).length
  return {...s,copies:s.copies+(n>=b.minimum?b.extra:0),bonus:undefined}
}

export function giveCopies(hand:Match['hand'],s:CopyCards,card:Card){
  let n=0
  while(n<s.copies&&hand.add({...card},s.delta,s.fixed))n++
  return n
}

export function copyCards(g:Context,s:CopyCards,ally:boolean,unit?:number){
  s=resolvedCopy(g,s,ally,unit)
  const hand=ally?g.hand:g.opposingHand
  const pool=copyPool(g,s,ally,{unit})
  let added=0
  for(let i=0;i<s.amount&&pool.length&&hand.cards.length<10;i++){
    const at=s.order==='random'&&pool.length>1?Math.floor(g.random()*pool.length):0
    const card=s.repeat?pool[at]:pool.splice(at,1)[0]
    added+=giveCopies(hand,s,card)
  }
  // Both players see the battle log. Never print a private hand or deck identity.
  const reason=added===s.amount*s.copies?'':hand.cards.length===10?' · рука заполнена':' · недостаточно подходящих карт'
  g.history.step('Копирование · добавлено в руку: '+added+reason)
}

// Provide examples only in editor trials. Normal matches read actual player zones.
export function seedCopyTrial(g:Match,selected:Card){
  const examples=g.deck.filter(c=>c.cardId!==selected.cardId)
  for(const effect of selected.recipe?.effects??[])for(const step of effect.steps){
    if(!('action' in step))continue
    const s=step.action==='chooseCard'&&step.mode==='copy'?step.copy:step
    if(s.action!=='copyCards')continue
    const pool=examples.filter(c=>copyMatches(s,c))
    if(s.from==='deck'&&s.side==='enemy')g.trialDeck=examples
    if(s.from==='hand'&&s.side==='enemy'&&!g.opposingHand.cards.some(x=>copyMatches(s,x.card))){
      for(const card of pool.slice(0,4))g.opposingHand.add(card)
    }
    if(s.from==='history'){
      const owner=s.side==='ally'?g.arena.ownHero:g.arena.enemyHero
      for(const card of pool.slice(0,s.amount))g.played.push({owner,card})
    }
  }
}
