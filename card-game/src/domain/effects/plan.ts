import {matches,type Candidate} from './filters.ts'
import type {Recipe,Step,Trigger} from './model.ts'

type Snapshot={chosen?:Candidate,enemyUnits:number,chosenFrozen?:boolean}
type Command=Exclude<Step,{if:string}|{action:'heal'}>|{action:'heal',target:'chosenCharacter'|'ownHero',amount:number}

// Resolve one event against a snapshot. The arena owns damage, targeting and timing.
export function plan(recipe:Recipe,event:Trigger,state:Snapshot):Command[]{
  const commands:Command[]=[]
  function visit(steps:Step[]){
    for(const step of steps){
      if('if' in step){
        if(step.if==='matches'){
          if(!state.chosen&&event==='enter')continue
          if(!state.chosen)throw Error('Не выбрана цель')
          visit(matches(step.test,state.chosen)?step.then:step.else)
          continue
        }
        if(state.chosenFrozen===undefined)throw Error('Не выбрано существо')
        visit(state.chosenFrozen?step.then:step.else)
      }else if(step.action==='heal'){
        const n=step.amount
        const amount=typeof n==='number'?n:Math.min(n.cap,n.factor*state.enemyUnits)
        if(amount)commands.push({...step,amount})
      }else commands.push(step)
    }
  }
  for(const effect of recipe.effects)if(effect.when===event)visit(effect.steps)
  return commands
}
