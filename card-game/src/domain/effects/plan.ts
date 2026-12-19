import {hasSurvivor,matches,type Candidate} from './filters.ts'
import type {Recipe,Step,Trigger} from './model.ts'

type Snapshot={played?:(filter:import('./playHistory.ts').PlayFilter)=>boolean,board?:readonly Candidate[],chosen?:Candidate,enemyUnits:number,chosenFrozen?:boolean}
type Command=Exclude<Step,{if:string}|{action:'heal'}>|{action:'heal',fx?:import('../actionFx.ts').ActionFx,target:'chosenCharacter'|'ownHero',amount:number}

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
      }else if(step.action==='damage'&&step.previous&&state.played?.(step.previous.filter)){
        commands.push({...step,amount:step.previous.amount})
      }else if(step.action==='heal'){
        const n=step.amount
        const amount=typeof n==='number'?n:Math.min(n.cap,n.factor*state.enemyUnits)
        if(amount)commands.push({...step,amount})
      }else commands.push(step)
    }
  }
  for(const effect of recipe.effects)if(effect.when===event&&
    (!effect.requires||hasSurvivor(effect.requires,state.board??[])))visit(effect.steps)
  return commands
}
