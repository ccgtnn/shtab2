import {reserve} from './objectives.ts'
import type {Match} from '../arena/match.ts'
import {projectedDraws} from './forecast.ts'
import {actions,execute,layout,observe,settle,type Action} from './simulator.ts'

// Only simulated information can affect a branch. Random effects and
// projected draws disqualify the whole continuation from a guaranteed win.
export function simulate(source:Match,step:Action){
  const game=observe(source)
  let random=false
  game.random=()=>{random=true;return .5}
  if(!execute(game,step,layout(game))||!settle(game,step))return
  return {game,uncertain:random||projectedDraws.has(game.duel!.active)}
}

// Verify one ordering instead of expanding every permutation of face attacks.
// Failure is inconclusive: the caller keeps searching its normal frontier.
export function* finish(source:Match,visited:number,budget:number){
  let g=source
  const steps:Action[]=[]
  while(visited<budget&&!g.arena.closed){
    const step=actions(g).find(m=>m.kind==='attack'&&m.to===g.arena.enemyHero)
    if(!step)break
    if(visited&&visited%4===0)yield
    visited++
    const next=simulate(g,step)
    if(!next||next.uncertain)break
    g=next.game
    steps.push(step)
    if(g.arena.shown[g.arena.enemyHero]===0&&g.arena.shown[g.arena.ownHero]>0)
      return {visited,steps}
  }
  return {visited,steps:[]}
}

// Keep one promising attack alongside the usual board and model evaluation.
// Bonus damage from a previous play may make a cheap starter worth retaining.
export function attackLine<T extends {game:Match,reach:number,uncertain:boolean}>(lines:T[],initial:number){
  let best:T|undefined,high=-Infinity
  for(const line of lines){
    if(line.uncertain||line.reach<initial)continue
    const extra=reserve(line.game,'win')
    if(line.reach===initial&&extra===line.game.hand.mana)continue
    const score=line.reach*10+extra
    if(score>high){best=line;high=score}
  }
  return best
}
