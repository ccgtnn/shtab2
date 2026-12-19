import type {Destroy} from '../domain/effects/destroy.ts'
import type {Match} from './match.ts'
import {accepts,protectedFromSpell} from './targets.ts'
import {targetsFor} from './area.ts'

type Board=Pick<Match,'arena'|'states'|'attacks'>

// Preview is deterministic. Only a direct spell must honor ward and explicit targeting.
export function destroyPool(g:Board,step:Destroy,source:number){
  const direct=step.target==='chosenUnit'
  return targetsFor(g,{target:'allOthers',filter:step.filter},source).filter(id=>{
    const state=g.states.get(id)
    return !state.barrier&&(!direct||!protectedFromSpell(g,id)&&accepts(g,'creature',id))
  })
}

export function resolveDestroy(g:Match,step:Destroy&import('../domain/actionFx.ts').Decorated,source:number,to?:number){
  // A chosen target was validated before payment and before the source's auras appeared.
  let ids=step.target==='chosenUnit'?(to===undefined?[]:[to]):destroyPool(g,step,source)
  if(!ids.length){
    g.history.step('Уничтожение · нет подходящих существ')
    return
  }
  if(step.target==='randomUnit')ids=[ids[Math.floor(g.random()*ids.length)]]
  const fx=step.fx
  if(fx)ids.forEach((id,i)=>g.arena.onAbility?.(fx,source,id,i>0,true))
  g.cries.destroy(g,ids,g.arena.hero(source),fx)
}
