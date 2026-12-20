import type {ActionFx} from '../domain/actionFx.ts'
import {effectFactor} from '../domain/auras.ts'
import type {burnGroups} from '../domain/effects/modifiers.ts'
import type {Match} from './match.ts'
import type {CreatureStates,Damage} from '../domain/creatureStates.ts'

export function changeBurn(states:CreatureStates,id:number,delta:number){
  const state=states.get(id)
  if(delta>0&&state.barrier)return 0
  const before=state.burn??0
  const burn=Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,before+delta))
  if(before!==burn)states.grant(id,{burn})
  return Math.abs(burn-before)
}

type Board=Pick<Match,'arena'|'states'>
export function applyBurn({arena,states}:Board,ids:number[],amount:number,fx?:ActionFx,source=arena.ownHero){
  const rows=[arena.row(0),arena.row(1)]
  const factors=([0,1] as const).map(side=>effectFactor(rows,states,'burn',side))
  let added=0
  for(const id of ids){
    const side=arena.friendly(id)||id===arena.ownHero?0:1
    if(!arena.shown[id])continue
    const delta=changeBurn(states,id,amount*factors[side])
    if(delta&&fx)arena.onAbility?.(fx,source,id,added>0)
    added+=delta
  }
  return added
}

export function burnGroup(g:Board,target:keyof typeof burnGroups,amount:number,fx?:ActionFx,source=g.arena.ownHero){
  const {arena}=g
  const enemies=arena.row(1)
  if(target==='enemyUnits')return applyBurn(g,enemies,amount,fx,source)
  const ids=target==='allies'?[]:[arena.enemyHero,...enemies]
  if(target!=='enemies')ids.push(arena.ownHero,...arena.row(0))
  return applyBurn(g,ids,amount,fx,source)
}

export type BurnHit={id:number,burn:number,loss:Damage}

export function tickBurn(g:Match,side:0|1){
  const {arena,states}=g
  const rows=[arena.row(0),arena.row(1)]
  const hero=side?arena.enemyHero:arena.ownHero
  const factor=effectFactor(rows,states,'burnDamage',side)
  const hits=[hero,...rows[side]].flatMap(id=>{
    const burn=states.get(id).burn
    return burn?[{id,burn,loss:states.damage(id,Math.min(Number.MAX_SAFE_INTEGER,burn*factor),arena.shown[id])}]:[]
  })
  if(!hits.length)return
  for(const {id,loss,burn} of hits){
    changeBurn(states,id,-1)
    const name=arena.card(id)?.name??(arena.hero(id)?'Герой':'Существо')
    g.history.step(name+' · горение '+burn+(factor>1?' ×'+factor:'')+' · урон '+loss.hp+(loss.armor?' · броня −'+loss.armor:''))
    states.absorb(id,loss)
    arena.hurt(id,loss.hp)
  }
  g.onBurn?.(hits)
  return rows
}
