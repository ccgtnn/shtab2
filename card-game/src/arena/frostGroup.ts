import {defaults,type Frost,type School} from '../animation/frost.ts'
import {presets} from '../animation/presets.ts'
import {sample} from '../domain/effects/sample.ts'
import type {FrostGroup} from '../domain/effects/frostGroup.ts'
import type {Arena} from '../animation/arena.ts'
import type {Circle} from '../scene/aim.ts'
import type {Match} from './match.ts'

export function frostPool(g:Pick<Match,'arena'|'states'>,s:FrostGroup){
  const ids=g.arena.row(1)
  if(s.scope==='enemies')ids.push(g.arena.enemyHero)
  return ids.filter(id=>g.states.canFreeze(id)&&g.arena.canTarget(id))
}

// Both the legacy wave and authored spells share the same clock and contacts.
export function launchFrost(arena:Arena,frost:Frost,origin:Circle,targets:number[],variant:School,damage:(id:number)=>number){
  const profile=defaults(variant)
  if(!frost.start(arena,profile,origin,targets))return false
  targets.forEach((to,index)=>arena.pulse(to,{
    kind:'wave',frost:true,chain:0,index,origin,neighbors:[],damage:damage(to)
  },{...presets.medium,dash:profile.flightMs}))
  return true
}

export function freezeGroup(g:Match,s:FrostGroup,bonus=0){
  const pool=frostPool(g,s)
  const targets=s.limit?sample(pool,s.limit,g.random):pool
  return launchFrost(g.arena,g.cries.frost,g.cries.origin,targets,s.limit?'volley':s.scope==='enemies'?'wave':'blizzard',
    id=>s.frozenDamage&&g.states.get(id).freeze?s.frozenDamage+bonus:0)
}
