import type {Match} from './match.ts'
import type {HitStep} from '../domain/effects/filters.ts'
import {presets} from '../animation/presets.ts'

type Board=Pick<Match,'arena'|'random'|'field'>
export function targetsFor({arena}:Pick<Match,'arena'>,target:HitStep['target'],source:number){
  const enemies=arena.row(1)
  if(target==='allOthers')return [...arena.row(0).filter(id=>id!==source),...enemies]
  if(target==='randomEnemy')return [...enemies,arena.enemyHero]
  return enemies
}

// Snapshot both rows before the first contact. All pulses land on the same tick.
export function areaHit(g:Board,source:number,step:HitStep,bonus=0){
  const candidates=targetsFor(g,step.target,source)
  if(!candidates.length)return false
  const random=step.target==='randomEnemy'||step.target==='randomEnemyUnit'
  const ids=random?[candidates[Math.floor(g.random()*candidates.length)]]:candidates
  return launchHits(g,source,ids,step.amount+bonus)
}

export function launchHits(g:Pick<Board,'arena'|'field'>,source:number,ids:number[],damage:number){
  const {arena}=g
  const origin=g.field.points[source]??g.field.points[arena.ownHero]
  if(ids.some(id=>arena.busy(id)||id!==arena.ownHero&&!arena.friendly(id)&&!arena.canTarget(id)))return false
  ids.forEach((to,index)=>arena.pulse(to,{kind:'bolt',friendlySpell:arena.friendly(to)||to===arena.ownHero,chain:0,index,
    neighbors:[],origin,damage,storm:{source,power:1,spell:'spark',count:ids.length}},
    {...presets.medium,dash:220}))
  return true
}
