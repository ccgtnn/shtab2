import type {Match} from '../arena/match.ts'
import {actions,glimpsed,type Action} from '../ai/simulator.ts'
import {features,type Preference} from '../ai/model.ts'
import {simulate} from '../ai/finish.ts'
import {evaluate} from '../ai/evaluate.ts'
import {plan} from '../ai/tactics.ts'
import {counterplay} from '../ai/counterplay.ts'

// Compare both choices with the same independent, model-free continuation.
// Abort on hidden draws, projected searches and random branches.
function after(g:Match,move:Action){
  const result=simulate(g,move)
  if(!result||result.uncertain||result.game.duel!.active.remaining<g.duel!.active.remaining)return
  return result.game
}
function consequence(first:Match){
  let g=first
  const line=plan(g,16)
  if(line.steps.length>4)return
  for(const move of line.steps){
    const next=after(g,move)
    if(!next)return
    g=next
  }
  if(g.arena.closed)return evaluate(g)
  const reply=counterplay(g,10)
  let step=reply.next()
  while(!step.done)step=reply.next()
  if(!step.value.uncertain)return evaluate(g)-step.value.loss
}

export function alternativesFor(g:Match,move?:Action){
  if(!move||glimpsed(g).length||g.secrets.count(g.arena.enemyHero))return
  const chosen=after(g,move)
  if(!chosen||chosen.arena.closed)return
  const key=JSON.stringify(move)
  const alternatives=actions(g).filter(m=>JSON.stringify(m)!==key)
  // Prefer a different target for the same attack or card. Limit extra work
  // even when a large board offers dozens of otherwise legal targets.
  const same=(m:Action)=>m.kind===move.kind&&('id' in m&&'id' in move?m.id===move.id:true)
  alternatives.sort((a,b)=>Number(same(b))-Number(same(a)))
  let other:Match|undefined,replacement:Action|undefined,high=-Infinity
  for(const m of alternatives.slice(0,3)){
    const next=after(g,m)
    if(!next||next.arena.closed)continue
    const score=evaluate(next)
    if(score>high){other=next;replacement=m;high=score}
  }
  if(other&&replacement)return {chosen,other,replacement}
}

export function decision(g:Match,path:string,move?:Action):Preference|undefined{
  const options=alternativesFor(g,move)
  if(!options)return
  const {chosen,other}=options
  const a=consequence(chosen),b=consequence(other)
  if(a===undefined||b===undefined||Math.abs(a-b)<2)return
  const x=features(chosen,path),y=features(other,path)
  if(x.every((v,i)=>v===y[i]))return
  return a>b?{preferred:x,other:y}:{preferred:y,other:x}
}
