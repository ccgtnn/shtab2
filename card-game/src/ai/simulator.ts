import {powerTargets} from '../arena/heroPower.ts'
import {Match} from '../arena/match.ts'
import {read,type Board} from '../arena/layout.ts'
import {accepts,spellEligible,spellTarget} from '../arena/targets.ts'
import {cryTargets} from '../arena/battlecry.ts'
import type {Card} from '../domain/cards.ts'
import type {Offer} from '../arena/cardChoice.ts'

export type Action={kind:'power',to:number}|{kind:'attack',id:number,to:number}|{kind:'cast',id:number,to:number}|
  {kind:'equip',id:number}|{kind:'summon',id:number,to:number,slot:number}
const unknown:Card={kind:'creature',name:'?',art:'06',description:'',cost:100,health:1,attack:0}
const options=read(null,'desktop')
export function layout(g:Match){
  const b=g.layout(1366,768,options)
  g.motion.place(g.hand.cards,b.hand,b.cards)
  return b
}

// Only settled, visible data crosses this boundary. Never clone the Match, RNG,
// deck arrays, opponent's cards, unresolved offers or secret registry.
export function observe(source:Match){
  const duel=source.duel!
  const g=new Match([],100,source.library)
  g.prepareDuel([],[],()=>0,duel.players.map(p=>p.faction))
  const d=g.duel!
  d.turn=duel.turn
  for(const p of d.players){
    const original=duel.players[p.seat]
    p.powerUsed=original.powerUsed
    p.maximum=original.maximum
    p.fatigue=original.fatigue
    p.maskPile(original.remaining,unknown)
    if(p===d.active)p.hand.copyHand(source.hand)
    else{
      for(let i=0;i<original.hand.cards.length;i++)p.hand.add(unknown)
    }
  }
  g.hand=d.active.hand
  g.arena.copyBoard(source.arena)
  g.states.copyBoard(source.states)
  g.attacks.copyTurn(source.attacks)
  g.quests.copy(source.quests)
  g.plays.copyVisible(source.plays,g.arena.ownHero)
  for(const entry of g.played)if(entry.hidden)g.secrets.arm(entry)
  g.secrets.copyOwn(source.secrets,g.arena.ownHero)
  g.graveyard.push(...source.graveyard.map(x=>({...x})))
  g.gear.copyGear(source.gear)
  g.reactions.copyCounters(source.reactions)
  g.schoolPrices.copyPrices(source.schoolPrices)
  g.random=()=>.5
  return g
}

export function actions(g:Match){
  const a=g.arena,own=a.row(0),enemy=a.row(1),foes=[a.enemyHero,...enemy]
  const result:Action[]=[]
  for(const id of [...own,a.ownHero]){
    if(g.canAttack(id))for(const to of foes)if(accepts(g,'attack',to,id))result.push({kind:'attack',id,to})
  }
  for(const {id,card} of g.hand.cards){
    if(card.cost===unknown.cost||g.reason(id))continue
    if(card.kind==='weapon')result.push({kind:'equip',id})
    else if(card.kind==='spell'){
      const kind=spellTarget(card.spell,card.recipe)
      const targets=kind==='free'||kind==='row'?[-1]:[...foes,...own,a.ownHero]
      for(const to of targets)if(accepts(g,kind,to)&&spellEligible(g,to,card.recipe))result.push({kind:'cast',id,to})
    }else{
      const targets=cryTargets(g,card)
      const slots=own.length&&[card,...own.map(n=>a.card(n))].some(c=>
        c?.abilities?.aura?.kind==='neighbors'||c?.abilities?.auras?.some(s=>s.kind==='neighbors'))
        ?Array.from({length:own.length+1},(_,i)=>i):[own.length]
      for(const to of targets.length?targets:[-1])for(const slot of slots)result.push({kind:'summon',id,to,slot})
    }
  }
  for(const to of powerTargets(g))result.push({kind:'power',to})
  return result
}

export function execute(g:Match,move:Action,b:Board){
  switch(move.kind){
    case 'power':return g.usePower(move.to)
    case 'attack':return g.attack(move.id,move.to)
    case 'cast':return g.cast(move.id,move.to)
    case 'equip':return g.equip(move.id)
    case 'summon':{
      const p=g.field.expanded()[move.slot]
      return !!p&&g.aim(move.id,p,false,b)&&g.drop(p,b)
    }
  }
}

export function answer(offer:Offer){
  if(offer.skip&&offer.preferSkip)return null
  const values=offer.cards.map(c=>c.cost===unknown.cost?0:c.cost)
  return values.indexOf(Math.max(...values))
}
export function settle(g:Match,move?:Action){
  for(let i=0;i<180;i++){
    layout(g)
    g.field.advance(1000)
    g.play.advance(1000)
    const q=g.decisions.pending
    if(q)g.decisions.answer(q,answer(q))
    if(g.choosing&&!(move?.kind==='summon'&&g.chooseCry(move.to)))return false
    g.advance(1000)
    if(!g.resolving&&!g.play.active&&!g.field.moving&&!g.casting&&!g.strike&&!g.needsLayout)return true
    if(g.arena.finished&&!g.resolving)return true
  }
  return false
}
