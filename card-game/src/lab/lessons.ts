import type {LessonStats} from '../ai/archive.ts'
import type {Review,Position} from '../ai/replay.ts'
import {adjustment,features,type Model} from '../ai/model.ts'
import {capacity,context,signature,type Example} from '../ai/priorities.ts'
import {simulate} from '../ai/finish.ts'
import {observe,type Action} from '../ai/simulator.ts'
import {achieved} from '../ai/objectives.ts'
import {plan} from '../ai/tactics.ts'
import {restore,maxCommands} from './positions.ts'
import {trainingSeed} from './training.ts'
import {reviewBudget} from './review.ts'
import {checkSolution} from './puzzles.ts'

export type Case={position:Position,budget:number}


function eligible(seed:number){
  return Number.isInteger(seed)&&seed>0&&seed<200000000&&trainingSeed(seed,2)===seed
}

export function casesFor(reviews:Review[],path:string){
  const cases:Case[]=[],seen=new Set<string>()
  for(const r of reviews.slice().reverse())for(const {position,seat} of r.misses){
    const {seed,decks}=position
    if(decks[seat]!==path||!eligible(seed)||![12,32,96].includes(r.budget))continue
    const key=JSON.stringify(position)
    if(seen.has(key))continue
    seen.add(key)
    cases.push({position,budget:r.budget})
    if(cases.length===12)return cases
  }
  return cases
}

// Recompute the demonstration from visible data. Never take an archived answer
// or an unverified action sequence as a training label.
function demonstration(path:string,position:Position){
  const g=restore(position)
  if(g.arena.closed||position.decks[g.duel!.active.seat]!==path||g.secrets.count(g.arena.enemyHero))return
  let view=observe(g)
  const line=plan(view,reviewBudget,false,undefined,'win')
  if(!line.lethal||!checkSolution({position,goal:'win',set:'exam'},line.steps))return
  const examples:Example[]=[]
  for(const move of line.steps){
    const next=simulate(view,move)
    if(!next||next.uncertain)return
    examples.push({x:context(view,features(view,path)),move:signature(view,move)})
    view=next.game
  }
  return examples
}

// Replan at every step under the original battle budget. Do not count a
// simulated win unless the engine also accepts it on the actual position.
export function solves(model:Model,{position,budget}:Case){
  let view=observe(restore(position))
  const bonus=adjustment(model,model.path!),moves:Action[]=[]
  while(!view.arena.closed&&moves.length<maxCommands){
    const move=plan(view,budget,false,bonus).steps[0]
    if(!move)return false
    const next=simulate(view,move)
    if(!next||next.uncertain)return false
    moves.push(move)
    view=next.game
  }
  return achieved(view,'win')&&checkSolution({position,goal:'win',set:'exam'},moves)
}

export function learn(model:Model,cases:Case[]){
  if(!model.path||!cases.length)return {model}
  const examples=new Map<string,Example>(),valid:Case[]=[]
  for(const e of model.examples??[])examples.set(JSON.stringify(e.x),e)
  for(const item of cases.slice().reverse()){
    const {seed}=item.position
    if(!eligible(seed))continue
    try{
      const demo=demonstration(model.path,item.position)
      if(!demo)continue
      valid.push(item)
      for(const e of demo){
        const key=JSON.stringify(e.x)
        examples.delete(key)
        examples.set(key,e)
      }
    }catch{continue} // A replay from older rules may no longer be legal.
  }
  if(!valid.length)return {model}
  const candidate={...model,examples:[...examples.values()].slice(-capacity)}
  const before=valid.map(item=>solves(model,item)),after=valid.map(item=>solves(candidate,item))
  const accepted=after.some((win,i)=>win&&!before[i])&&before.every((win,i)=>!win||after[i])
  const progress:LessonStats={total:valid.length,before:before.filter(Boolean).length,after:after.filter(Boolean).length,accepted}
  return {model:accepted?candidate:model,progress}
}
