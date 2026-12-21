import {stack,type AppliedDelta,type GroupStats} from './effects/groupStats.ts'
import type {UnitAbilities} from './cards.ts'

export type Protection='divine'|'barrier'
export type CreatureState=UnitAbilities & Readonly<{
  marked?:boolean
  skipAttack?:boolean
  fixedPower?:{value:number,negative:boolean}
  attackOverride?:{from:'hp'|'maxHP',negative:boolean}
  drawMarks?:readonly {owner:number,amount:number,name:string}[]
  enemyWardOwners?:readonly number[]
  damageGuard?:boolean,deltas?:readonly AppliedDelta[],copiedAttack?:number,copiedHealth?:number,burn?:number,growth?:number,attackBonus?:number,turnAttack?:number,silenced?:boolean,suppressed?:boolean,freeze?:boolean}>
export type Damage={block?:Protection,armor:number,left:number,hp:number,poison:boolean}
const normal:CreatureState={}

// Identity belongs to a creature, never to the position it occupies in a row.
export class CreatureStates {
  private units=new Map<number,CreatureState>()
  onFreeze?:(id:number)=>void
  onShieldLost?:(id:number)=>void
  onDamage?:(id:number)=>void
  onAuraChange?:()=>void
  readonly protectedHeroes=new Set<number>()
  copyBoard(source:CreatureStates){
    this.units=new Map(source.units)
    for(const id of source.protectedHeroes)this.protectedHeroes.add(id)
  }
  get(id:number):CreatureState{
    const own=this.units.get(id)??normal
    return this.protectedHeroes.has(id)?{...own,barrier:true}:own
  }
  grant(id:number,state:CreatureState){
    const before=this.units.get(id)
    this.units.set(id,{...before,...state})
    if('copiedHealth' in state||'growth' in state||'auras' in state&&state.auras!==before?.auras||'aura' in state&&state.aura!==before?.aura)this.onAuraChange?.()
  }
  modify(ids:readonly number[],step:GroupStats,owner:number){
    for(const id of ids){
      const unit=this.units.get(id)
      this.units.set(id,{...unit,deltas:stack(unit?.deltas,step,owner)})
    }
    if(ids.length&&step.health)this.onAuraChange?.()
  }
  private expire(keep:(d:AppliedDelta)=>boolean){
    let changed=false
    for(const [id,unit] of this.units){
      if(!unit.deltas?.length)continue
      const deltas=unit.deltas.filter(keep)
      if(deltas.length===unit.deltas.length)continue
      this.units.set(id,{...unit,deltas})
      changed=true
    }
    if(changed)this.onAuraChange?.()
  }
  beginTurn(hero:number){
    this.expire(d=>d.duration!=='nextStart'||d.owner!==hero)
    for(const [id,unit] of this.units)if(unit.enemyWardOwners?.includes(hero)){
      this.grant(id,{enemyWardOwners:unit.enemyWardOwners.filter(owner=>owner!==hero)})
    }
  }
  protectFromEnemySpells(id:number,owner:number){
    const owners=this.get(id).enemyWardOwners??[]
    if(!owners.includes(owner))this.grant(id,{enemyWardOwners:[...owners,owner]})
  }
  setPower(id:number,value:number,base:number){
    const deltas=this.get(id).deltas?.filter(d=>d.health).map(d=>({...d,attack:0}))
    this.grant(id,{fixedPower:{value,negative:value<base},attackOverride:undefined,
      copiedAttack:undefined,attackBonus:undefined,turnAttack:undefined,deltas})
  }
  boost(id:number,amount:number){
    this.grant(id,{turnAttack:(this.get(id).turnAttack??0)+amount})
  }
  canFreeze(id:number){return !this.get(id).barrier}
  freeze(id:number){
    if(!this.canFreeze(id))return false
    const fresh=!this.get(id).freeze
    this.grant(id,{freeze:true})
    if(fresh)this.onFreeze?.(id)
    return true
  }
  cleanse(id:number,part:keyof typeof import('./effects/unitChanges.ts').removable,innate:UnitAbilities={}){
    const state={...this.units.get(id)}
    if(state.deltas)state.deltas=state.deltas.filter(d=>part==='buffs'?(d.attack||d.health)<0:part==='debuffs'&&(d.attack||d.health)>0)
    if(state.fixedPower&&(part==='all'||state.fixedPower.negative===(part==='debuffs')))delete state.fixedPower
    if(state.attackOverride&&(part==='all'||state.attackOverride.negative===(part==='debuffs')))delete state.attackOverride
    if(part!=='debuffs'){
      delete state.enemyWardOwners
      delete state.growth
      delete state.attackBonus
      delete state.turnAttack
      delete state.copiedAttack
      delete state.copiedHealth
      if(state.armor)state.armor=Math.min(state.armor,innate.armor??0)
      for(const key of ['divine','barrier','cloak','taunt','charge','rush','windfury','ward','poison','lifesteal','rebirth'] as const)
        if(!innate[key])delete state[key]
    }
    if(part!=='buffs'){
      delete state.drawMarks
      delete state.burn
      delete state.freeze
      delete state.marked
      delete state.skipAttack
      if(state.silenced){
        delete state.silenced
        delete state.suppressed
        // Restore text without refilling armor or consumed one-shot protections.
        const {armor,divine,barrier,cloak,rebirth,...text}=innate
        Object.assign(state,text)
      }
    }
    this.units.set(id,state)
    this.onAuraChange?.()
  }
  silence(id:number){
    const {armor,taunt,suppressed,aura,auras,growth,copiedHealth,deltas}=this.get(id)
    this.units.set(id,{silenced:true,armor,suppressed:!!(taunt||suppressed)})
    if(aura||auras?.length||growth||copiedHealth||deltas?.length)this.onAuraChange?.()
  }
  revive(id:number){
    const {rattle}=this.get(id)
    this.units.delete(id)
    if(rattle)this.grant(id,{rattle})
  }
  clear(){this.units.clear();this.protectedHeroes.clear();this.onAuraChange?.()}
  remove(id:number){this.units.delete(id)}
  removeDead(hp:readonly number[]){
    for(const id of this.units.keys())if(!hp[id])this.units.delete(id)
  }
  attack(id:number){
    if(this.get(id).cloak)this.grant(id,{cloak:false})
  }
  protection(id:number,damage:number):Protection|undefined{
    if(damage<=0)return
    const unit=this.get(id)
    if(unit.barrier||unit.damageGuard)return 'barrier'
    if(unit.divine)return 'divine'
  }
  damage(id:number,amount:number,hp:number,source?:number):Damage{
    if(amount>0&&this.get(id).marked)amount++
    const block=this.protection(id,amount)
    const before=this.get(id).armor??0
    const armor=block?0:Math.min(before,amount)
    const loss=block?0:amount-armor
    // An already lethal hit needs no second death sequence.
    const poison=!block&&amount>0&&loss<hp&&source!==undefined&&!!this.get(source).poison
    return {block,armor,left:before-armor,hp:loss,poison}
  }
  absorb(id:number,damage?:Damage){
    if(damage?.block==='divine'&&this.get(id).divine){
      this.grant(id,{divine:false})
      this.onShieldLost?.(id)
    }
    if(damage?.armor)this.grant(id,{armor:damage.left})
    if(damage&&damage.hp>0)this.onDamage?.(id)
  }
  endTurn(owners:readonly number[]){
    this.expire(d=>d.duration!=='turn')
    // These effects expire on either side at the end of the current turn.
    for(const [id,unit] of this.units)if(unit.barrier||unit.damageGuard||unit.turnAttack||unit.attackOverride)this.grant(id,{barrier:false,damageGuard:false,turnAttack:0,attackOverride:undefined})
    for(const id of owners){
      const state=this.get(id)
      if(state.freeze||state.skipAttack)this.grant(id,{freeze:false,skipAttack:false})
    }
  }
  allows(id:number,enemies:readonly number[],attack:boolean){
    const target=this.get(id)
    if(target.cloak)return false
    return !attack||target.taunt||!enemies.some(other=>{
      const unit=this.get(other)
      return unit.taunt&&!unit.cloak
    })
  }
}
