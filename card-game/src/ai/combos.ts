import {buffTargets} from './buffTargets.ts'
import {survival} from './survival.ts'
import {projected} from './defense.ts'
import {replies} from './spellRisk.ts'
import {recipients} from '../arena/groupStats.ts'
import type {Match} from '../arena/match.ts'
import type {Card} from '../domain/cards.ts'
import {selectedStep} from '../domain/effects/filters.ts'
import {matchesPlay} from '../domain/effects/playHistory.ts'
import {simulate} from './finish.ts'
import {actions,observe,type Action} from './simulator.ts'

type Pair={first:number,last:number,delay:number,kind:'burn'|'series'|'damage',gain:number}

function ignites(card:Card){
  const step=selectedStep(card.recipe)
  if(!step||!('action' in step))return false
  if(step.action==='burn')return step.target==='enemies'||step.target==='everyone'
  return step.action==='sequence'&&step.target==='chosenCharacter'&&
    step.steps.some(s=>s.op==='burn'&&(!s.scope||s.scope==='target'))
}

export function combinations(g:Match){
  const pairs:Pair[]=[],p=g.duel!.active,hand=g.hand
  if(hand.cards.length<2||hand.cards.length>=10)return pairs
  for(const last of hand.cards){
    const step=selectedStep(last.card.recipe)
    if(!step||!('action' in step))continue
    let kind:Pair['kind'],gain:number
    if(step.action==='damage'&&step.previous&&!g.plays.has(g,step.previous.filter)){
      kind='damage'
      gain=step.previous.amount-step.amount
    }else if(step.action==='combo'&&step.mode!=='draw'&&!g.plays.has(g,'any')){
      kind='series'
      gain=step.amount*2
    }else if(step.action==='sequence'&&step.target==='chosenCharacter'&&step.filter?.burning&&
      step.steps.some(s=>s.op==='extinguish')&&step.steps.some(s=>s.op==='damage')&&
      !g.states.get(g.arena.enemyHero).burn){
      kind='burn'
      gain=2
    }else continue
    if(gain<=0)continue
    for(const first of hand.cards){
      if(first.id===last.id)continue
      if(kind==='burn'&&!ignites(first.card))continue
      if(step.action==='damage'&&step.previous&&!matchesPlay(first.card,step.previous.filter,p.faction))continue
      const cost=hand.cost(first.card)+hand.cost(last.card)
      if(cost<=hand.mana||cost>Math.min(10,p.maximum+2))continue
      const delay=Math.max(1,cost-p.maximum)
      if(hand.cards.length+delay>10)continue
      pairs.push({first:first.id,last:last.id,delay,kind,gain})
    }
  }
  return pairs.sort((a,b)=>a.delay-b.delay||b.gain-a.gain).slice(0,4)
}

// Value a board that can attack together after summoning sickness expires.
// Consider only buffs already in hand, not cards inferred by the draw forecast.
export function formation(source:Match,options=replies(source)){
  const buffs=source.hand.cards.flatMap(({id,card})=>{
    if(card.kind!=='spell')return []
    const step=selectedStep(card.recipe)
    if(!step||!('action' in step)||step.action!=='groupStats'||step.attack<=0||
      step.duration!=='turn'||step.filter?.side!=='ally')return []
    return [{id,card,step}]
  })
  const single=buffTargets(source,options)
  if(!buffs.length&&!single)return
  return (g:Match)=>{
    if(g.arena.hasBorrowed||!g.arena.row(0).length)return 0
    const board=projected(g)
    let best=single?.(board)??0
    for(const {id,card,step} of buffs){
      if(!g.hand.cards.some(c=>c.id===id)||g.hand.cost(card)>Math.min(10,g.duel!.active.maximum+1))continue
      if(g.arena.row(0).length<2)continue
      const targets=recipients(board,step,board.arena.ownHero)
      if(targets.length>=2)best=Math.max(best,survival(board,targets,step.attack,options))
    }
    return best
  }
}

// A resource projection, not an opponent simulation. Do not pass the turn,
// draw cards, inspect piles or treat hypothetical damage as a real win.
function project(source:Match,delay:number){
  const g=observe(source),a=g.arena
  g.states.endTurn([a.ownHero,...a.row(0)])
  a.returnControl()
  g.states.beginTurn(a.enemyHero)
  g.states.endTurn([a.enemyHero,...a.row(1)])
  g.states.beginTurn(a.ownHero)
  g.gear.endTurn(g.duel!.active.seat)
  g.gear.endTurn(g.duel!.rival.seat)
  g.plays.nextTurn()
  g.reactions.newTurn()
  g.duel!.active.maximum=Math.min(10,g.duel!.active.maximum+delay)
  g.hand.setMana(g.duel!.active.maximum)
  return g
}

function play(g:Match,id:number,face:boolean){
  const a=g.arena
  return actions(g).find(m=>'id' in m&&m.id===id&&m.kind!=='attack'&&
    (face?'to' in m&&m.to===a.enemyHero:!('to' in m)||m.to<0||m.to===a.enemyHero||a.row(1).includes(m.to)))
}

export function probe(source:Match,pair:Pair){
  const g=project(source,pair.delay)
  const first=play(g,pair.first,pair.kind==='burn')
  if(!first)return {visited:0,gain:0}
  const start=simulate(g,first)
  if(!start||start.uncertain||start.game.arena.closed)return {visited:1,gain:0}
  const last=play(start.game,pair.last,pair.kind==='burn')
  if(!last)return {visited:1,gain:0}
  const end=simulate(start.game,last)
  if(!end||end.uncertain||!end.game.arena.shown[end.game.arena.ownHero])return {visited:2,gain:0}
  const a=end.game.arena
  let gain=pair.gain
  if(pair.kind==='burn')gain=start.game.arena.shown[a.enemyHero]-a.shown[a.enemyHero]
  if(pair.kind==='damage'&&'to' in last&&a.shown[last.to]===start.game.arena.shown[last.to])gain=0
  return {visited:2,gain:Math.min(4,Math.max(0,gain))*(pair.delay===1 ? .85 : .5)}
}

// The usual hand score can prefer a one-damage power to cashing in a burn.
// Reward only damage already delivered above the next burn tick.
export function conversion(before:Match,after:Match,move:Action){
  if(move.kind!=='cast'||move.to!==before.arena.enemyHero)return 0
  const burn=before.states.get(move.to).burn??0
  if(!burn||after.states.get(move.to).burn)return 0
  const damage=before.arena.shown[move.to]-after.arena.shown[move.to]
  return Math.min(1,Math.max(0,damage-burn)*.5)
}
