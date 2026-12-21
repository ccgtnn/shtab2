import {observe} from '../ai/simulator.ts'
import {plan} from '../ai/tactics.ts'
import type {Miss,Position,Review} from '../ai/replay.ts'
import {advance,positionAt,restore} from './positions.ts'
import {beginPuzzle} from './puzzles.ts'
import {describe} from './series.ts'

export const reviewBudget=512
export function newReview(label:string,opponent:string,seed:number,budget:number):Review{
  return {label,opponent,seed,budget,limit:reviewBudget,games:0,checked:0,skipped:0,misses:[]}
}

// Only observed positions are searched. The private replay verifies an already
// chosen, deterministic line and never supplies moves to the planner.
function verify(position:Position,solution:Miss['solution']){
  const run=beginPuzzle({position,goal:'win',set:'exam'})
  const steps:string[]=[]
  try{
    for(const move of solution){
      steps.push(describe(run.g,move,true))
      run.play(move)
    }
  }catch{return}
  if(run.solved())return steps
}

export function* reviewGame(result:Review,record:Position,seatA:number){
  const g=restore(positionAt(record,0))
  type Decision={index:number,view:ReturnType<typeof observe>}
  const decisions:Decision[]=[]
  const game=++result.games
  for(const [index,move] of record.moves.entries()){
    const {turn,active:{seat}}=g.duel!
    if(g.secrets.count(g.arena.enemyHero))result.skipped++
    else decisions.push({index,view:observe(g)})
    advance(g,move)
    if(move&&!g.arena.closed)continue
    // Passing can also win, e.g. via fatigue at the beginning of the next turn.
    const own=g.duel!.active.seat===seat?g.arena.ownHero:g.arena.enemyHero
    if(g.arena.closed&&g.arena.shown[own]>0)break
    for(const {index:i,view} of decisions.reverse()){
      yield
      result.checked++
      const line=plan(view,reviewBudget,false,undefined,'win')
      if(!line.lethal)continue
      const position=positionAt(record,i)
      const steps=verify(position,line.steps)
      if(!steps)continue
      result.misses.push({game,turn,seat,participant:seat===seatA?0:1,position,
        actual:describe(view,record.moves[i]??undefined,true),solution:line.steps,steps})
      break
    }
    decisions.length=0
  }
}
