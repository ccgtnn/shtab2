import type {Match} from './match.ts'
import type {BattleFormation} from './formation.ts'
import {Duel} from '../domain/duel.ts'
import {Hand,type Card} from '../domain/cards.ts'
import {BattleGear} from './equipment.ts'
import {bindPrices} from './handEffects.ts'
import {tickBurn} from './burning.ts'
import {fatigue} from './draw.ts'

type SettleBurn=(rows:number[][])=>void
type Homes=ConstructorParameters<typeof Duel>[3]
const stats=[4,6,2,5,3,7,1].map((health,i)=>({health,attack:[3,5,2,4,1,5,1][i]}))

// Keep the match's listeners and shared caches across games.
export function clearBattle(g:Match,formation:Pick<BattleFormation,'reset'>){
  g.powerHeal=undefined
  g.gear=new BattleGear()
  g.decisions.clear()
  g.schoolPrices.clear()
  g.secrets.clear()
  g.plays.reset()
  g.graveyard.length=0
  g.trialDeck=undefined
  g.duel=undefined
  g.enemyTurn=false
  g.history.clear()
  g.clearFlights?.()
  g.entrances.clear()
  g.reactions.reset()
  g.guards.clear()
  g.aftermath=undefined
  g.cries.reset()
  g.states.clear()
  g.attacks.reset()
  g.spells.clear()
  g.play.reset()
  formation.reset()
  g.strike=undefined
}

// Simulation needs opening hands without a draw or turn-start effects.
export function prepareDuel(g:Match,first:readonly Card[],second:readonly Card[],shuffle:()=>number,homes?:Homes){
  g.arena.setupRows(0,0,stats,30)
  g.duel=new Duel([first,second],shuffle,seat=>g.arena.discountFor(seat),homes)
  for(const player of g.duel.players)bindPrices(g,player.hand)
}

export function preparePractice(g:Match,count:number,hand:number,foe:number){
  g.arena.setupRows(count,foe,stats,24)
  g.states.grant(g.arena.ownHero,{armor:4})
  g.hand=new Hand(()=>g.arena.spellDiscount)
  bindPrices(g,g.hand)
  g.hand.setMana(6)
  g.deck.slice(0,hand).forEach(c=>g.hand.add(c))
  g.prepareReserve()
}

export function beginTurn(g:Match,duel:Duel,settle:SettleBurn){
  const player=duel.active
  g.hand=player.hand
  const draw=player.begin()
  duel.draw=draw
  const id=g.arena.ownHero
  // Fatigue may reveal a secret. Open the new turn before damage callbacks.
  const entry=g.history.turn(duel.turn,player.seat,draw,0)
  if(draw==='fatigue')entry.loss=fatigue(g,player,id)
  startEffects(g,0,settle)
}

function startEffects(g:Match,side:0|1,settle:SettleBurn){
  if(g.arena.closed)return
  g.states.beginTurn(side?g.arena.enemyHero:g.arena.ownHero)
  const rows=tickBurn(g,side)
  if(rows)settle(rows)
  g.reactions.emit(g,'turnStart',side?g.arena.enemyHero:g.arena.ownHero)
}

// Called only after Match releases the previous action's cosmetic tail.
export function passTurn(g:Match,formation:Pick<BattleFormation,'request'>,settle:SettleBurn){
  g.reactions.emit(g,'turnEnd',g.enemyTurn?g.arena.enemyHero:g.arena.ownHero)
  g.states.endTurn([...g.arena.row(g.enemyTurn?1:0),g.enemyTurn?g.arena.enemyHero:g.arena.ownHero])
  for(const id of g.arena.returnControl()){
    g.justSummoned.delete(id)
    formation.request()
    g.history.step((g.arena.card(id)?.name??'Существо')+' возвращается к владельцу')
  }
  g.gear.endTurn(g.gear.seat(g,!g.enemyTurn))
  g.plays.nextTurn()
  g.reactions.newTurn()
  if(g.duel){
    g.attacks.reset()
    g.arena.passBoard()
    g.duel.turn++
    beginTurn(g,g.duel,settle)
    return
  }
  g.enemyTurn=!g.enemyTurn
  startEffects(g,g.enemyTurn?1:0,settle)
  if(!g.enemyTurn){
    g.attacks.reset()
    g.arena.spent.clear()
    if(g.player)g.player.powerUsed=false
    g.hand.setMana(8)
  }
}
