import {volley} from '../animation/actionTiming.ts'
import {candidate} from './targets.ts'
import {matches} from '../domain/effects/filters.ts'
import type {Match} from './match.ts'
import type {HitStep} from '../domain/effects/filters.ts'
import {presets} from '../animation/presets.ts'

type Board=Pick<Match,'arena'|'random'|'field'|'states'>
export function targetsFor(g:Pick<Match,'arena'|'states'>,{target,filter}:Pick<HitStep,'target'|'filter'>,source:number){
  const {arena}=g
  const enemies=arena.row(1)
  const pool=target==='allOthers'?[...arena.row(0).filter(id=>id!==source),...enemies]:
    target==='randomEnemy'?[...enemies,arena.enemyHero]:enemies
  return filter?pool.filter(id=>matches(filter,candidate(g,id))):pool
}

// Snapshot both rows before the first contact. Simultaneous contact is the default.
export function areaHit(g:Board,source:number,step:HitStep,bonus=0){
  const candidates=targetsFor(g,step,source)
  if(!candidates.length)return false
  const random=step.target==='randomEnemy'||step.target==='randomEnemyUnit'
  const ids=random?[candidates[Math.floor(g.random()*candidates.length)]]:candidates
  return launchHits(g,source,ids,step.amount+bonus,step.fx)
}

export function launchHits(g:Pick<Board,'arena'|'field'>,source:number,ids:number[],damage:number|((id:number)=>number),fx?:import('../domain/actionFx.ts').ActionFx,frost=false){
  const {arena}=g
  if(ids.some(id=>arena.busy(id)||id!==arena.ownHero&&!arena.friendly(id)&&!arena.canTarget(id)))return false
  const plan=fx?volley(fx,source,ids):ids.map(to=>({from:source,to,start:0,fx:undefined}))
  plan.forEach(({from,to,start,fx},index)=>{
    const origin=g.field.points[from]??g.field.points[arena.ownHero]
    const hit=arena.pulse(to,{...(fx?{fx}:{}),...(frost?{frost}:{}),kind:frost?'wave':'bolt',friendlySpell:arena.friendly(to)||to===arena.ownHero,chain:0,index,
      neighbors:[],origin,damage:typeof damage==='number'?damage:damage(to),storm:{source:from,power:1,spell:'spark',count:ids.length}},
      {...presets.medium,dash:fx?.ms??220})
    if(!hit||!fx)return
    if(start)hit.elapsed=-start
    else arena.onAbilityLaunch?.(fx,from,to,index>0)
  })
  return true
}
