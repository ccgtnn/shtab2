import {Ice,iceBurstMs,shardPreset} from '../animation/ice.ts'
import type {Arena} from '../animation/arena.ts'
import type {ArenaSummon} from '../animation/arenaSummon.ts'
import type {Hand} from '../domain/cards.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'
import type {AttackTurn} from './attacks.ts'
import type {BattleHistory} from './history.ts'
import type {Creature} from '../domain/cards.ts'
import {presets} from '../animation/presets.ts'
import {accepts} from './targets.ts'

type Context={
  arena:Arena,states:CreatureStates,attacks:AttackTurn,history:BattleHistory,play:ArenaSummon,hand:Hand,
  field:{points:import('../scene/aim.ts').Circle[]}
}

export function acceptsCry(g:Context,card:Creature,id:number){
  const cry=card.battlecry
  return cry?.kind==='freeze'&&g.states.canFreeze(id)&&accepts(g,cry.target,id)
}

export function cryTargets(g:Context,card:Creature){
  const cry=card.battlecry
  if(cry?.kind!=='freeze')return []
  const {arena}=g
  return [...arena.row(0),...arena.row(1),arena.ownHero,arena.enemyHero]
    .filter(id=>acceptsCry(g,card,id))
}

function commitCry(g:Context,to:number){
  const pending=g.play.preview
  if(!pending||g.play.arrival||!acceptsCry(g,pending.card,to))return
  const {card,slot,id}=pending
  const source=g.hand.summon(id,unit=>unit===card?g.arena.insert(unit,slot):undefined)
  if(source===undefined)return
  g.play.preview=undefined
  return {source,card}
}

function freeze(g:Context,to:number){
  if(!g.states.freeze(to))return
  const {arena}=g
  const ally=arena.friendly(to)||to===arena.ownHero
  const target=arena.hero(to)?ally?'наш герой':'герой соперника':
    (ally?'союзник':'враг')+' №'+(arena.row(ally?0:1).indexOf(to)+1)
  g.history.freeze(target)
}

// Same impact, damage, protection and death pipeline as row spells, without spell power.
function frostWave(g:Context,source:number,damage:number){
  const {arena,field}=g
  const rows=[arena.row(0),arena.row(1)]
  if(!rows[1].length)return
  rows[1].forEach((to,index)=>arena.pulse(to,{
    kind:'wave',chain:0,index,origin:field.points[source],neighbors:[],damage
  },{...presets.medium,dash:205}))
  return {rows,name:'Боевой клич',cost:0,frost:true}
}

export class Battlecries {
  landing?:number
  cue?:{id:number,age:number}
  readonly ice=new Ice()
  onIce?:()=>void
  get pending(){return this.landing!==undefined||this.ice.flying}
  reset(){this.landing=this.cue=this.ice.shot=undefined}
  advance(g:Context,dt:number){
    if(g.arena.paused)return
    if(this.ice.shot)this.ice.advance(dt,g.arena,to=>{
      freeze(g,to)
      this.onIce?.()
    },iceBurstMs)
    // 1.05 seconds at the slowest supported workshop speed (25%).
    if(this.cue&&(this.cue.age+=dt)>=4200)this.cue=undefined
  }
  choose(g:Context,to:number,register:(id:number,card:Creature)=>void){
    const play=commitCry(g,to)
    if(!play)return false
    register(play.source,play.card)
    this.cue={id:play.source,age:0}
    const {variant,intensity,flightMs}=shardPreset
    this.ice.launch(play.source,to,variant,intensity/100,flightMs)
    return true
  }
  land(g:Context){
    const id=this.landing
    this.landing=undefined
    if(id===undefined)return
    const cry=g.arena.card(id)?.battlecry
    if(cry?.kind!=='frostWave')return
    const cast=frostWave(g,id,cry.damage)
    if(cast)this.cue={id,age:0}
    return cast
  }
}
