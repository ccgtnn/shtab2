import {groupText,type GroupStats} from '../domain/effects/groupStats.ts'
import {matches} from '../domain/effects/filters.ts'
import {candidate} from './targets.ts'
import type {Match} from './match.ts'

type Board=Pick<Match,'arena'|'states'>
export function recipients(g:Board,s:GroupStats,source:number){
  const a=g.arena,ally=source===a.ownHero||a.friendly(source)
  const own=a.row(ally?0:1),index=own.indexOf(source)
  const pool=s.target==='neighbors'?own.filter((_,i)=>index>=0&&Math.abs(i-index)===1):
    [...own,...a.row(ally?1:0)].filter(id=>s.target==='allUnits'||id!==source)
  return pool.filter(id=>{
    if(!s.filter)return true
    const unit=candidate(g,id)
    return matches(s.filter,{...unit,ally:unit.ally===ally})
  })
}

export function applyGroup(g:Match,s:GroupStats&import('../domain/actionFx.ts').Decorated,source:number){
  const ids=recipients(g,s,source)
  const a=g.arena
  const fx=s.fx
  if(fx)ids.forEach((id,i)=>a.onAbility?.(fx,source,id,i>0))
  g.states.modify(ids,s,source===a.ownHero||a.friendly(source)?a.ownHero:a.enemyHero)
  g.history.step(groupText(s)+' · '+(ids.length?'целей: '+ids.length:'нет подходящих целей'))
}
