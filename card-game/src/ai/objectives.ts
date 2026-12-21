import {selectedStep} from '../domain/effects/filters.ts'
import type {Match} from '../arena/match.ts'
import type {Action} from './simulator.ts'

export type Objective='win'|'clear'
export function achieved(g:Match,goal:Objective){
  const a=g.arena
  return a.shown[a.ownHero]>0&&(goal==='win'?a.shown[a.enemyHero]===0:!a.row(1).length)
}

// Only rank unfinished lines. Ready damage is an estimate, never a victory.
export function progress(g:Match,goal:Objective,reach:number){
  const a=g.arena
  if(goal==='win')return reach
  let remaining=0,largest=0
  for(const id of a.row(1)){
    const s=a.effective(id)
    largest=Math.max(largest,a.shown[id])
    remaining+=a.shown[id]+(s.armor??0)+1+Number(!!s.divine)+Number(!!s.barrier)
  }
  // The strongest survivor sets the damage threshold for a sweep.
  return -remaining-2*largest
}

// Preserve inexpensive combo starters and unspent attacks for the next ply.
// This estimate only affects which continuations survive pruning.
export function reserve(g:Match,goal:Objective){
  const a=g.arena
  let score=g.hand.mana
  if(goal==='clear'){
    for(const id of [...a.row(0),a.ownHero])if(g.canAttack(id))score+=a.power(id)*5
  }
  for(const {card,id} of g.hand.cards){
    const s=selectedStep(card.recipe)
    if(!s||!('action' in s)||s.action!=='damage'||!s.previous||typeof s.amount!=='number')continue
    if(goal==='win'&&s.target!=='chosenCharacter'&&s.target!=='allEnemies')continue
    if(g.plays.has(g,s.previous.filter)&&!g.reason(id))score+=10*Math.max(0,s.previous.amount-s.amount)
  }
  return score
}

// Try actions aimed at the objective first, retaining indirect combinations.
export function order(g:Match,goal:Objective,moves:Action[]){
  const enemies=g.arena.row(1)
  function rank(m:Action){
    if(!('to' in m)||m.to<0)return goal==='clear'&&m.kind==='cast'?0:1
    if(goal==='win')return m.to===g.arena.enemyHero?0:1
    return enemies.includes(m.to)?0:m.to===g.arena.enemyHero?2:1
  }
  return moves.sort((a,b)=>rank(a)-rank(b))
}
