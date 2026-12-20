import type {Hit} from '../animation/arena.ts'
import type {Card} from '../domain/cards.ts'
import type {Match} from './match.ts'
import {launchRecipe} from './recipe.ts'
import {secretStep} from './secrets.ts'
import {afterPayment} from './spellActions.ts'
import type {CastState} from './spells.ts'

type Spell=Extract<Card,{kind:'spell'}>

// Failure leaves the hand intact. A paid spell can also finish immediately.
export function launchSpell(g:Match,id:number,card:Spell,to:number):{cast?:CastState}|undefined{
  const cost=g.hand.cost(card)
  const resolve=afterPayment(g,card,to,cost)
  const paid=g.hand.play(id,kind=>{
    if(resolve)return true
    if(card.recipe)return launchRecipe(g,card.recipe,to,kind,card.name,cost)
    return g.spells.start(kind,to,g.spellBonus(kind,to),card.damage,card.fx)
  })
  if(!paid)return

  const charges=g.schoolPrices.paid(g.arena.ownHero,card)
  const name=secretStep(card)?'Секрет':card.name
  if(charges.length)g.history.step(name+' · цена по школе · осталось применений: '+charges.join(', '))
  if(resolve){
    g.history.summon({name,cost})
    return {cast:resolve()||undefined}
  }
  if(g.cries.ice.flying)return {}
  return {cast:{rows:[g.arena.row(0),g.arena.row(1)],name,cost,frost:!!g.arena.tracks[0]?.pulse?.frost}}
}

type Combat=Pick<Match,'arena'|'spells'|'states'|'attacks'|'cries'|'history'>
type Events={sound?:(hit:Hit,contact:boolean)=>void,syncSummoned:()=>void}

// BattleSpells owns contact timing. Only Match can advance the rest of the turn.
export function advanceSpell(g:Combat,cast:CastState,dt:number,frame:{width:number,height:number},events:Events){
  const {arena,spells}=g
  const done=spells.advance(dt,frame,hit=>{
    events.sound?.(hit,true)
    if(hit.pulse?.silence&&arena.friendly(hit.to)){
      if(!g.attacks.remaining(hit.to,arena.effective(hit.to)))arena.spent.add(hit.to)
      events.syncSummoned()
    }
    if(cast.frost&&arena.shown[hit.to])g.states.freeze(hit.to)
    g.history.spell(cast,hit,arena.enemyHero)
  })
  if(!done)return
  if(cast.frost)g.cries.frost.reset()
  const resumed=cast.resume?.()??false
  return {resumed,remaining:spells.remainder}
}
