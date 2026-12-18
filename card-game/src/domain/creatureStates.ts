import type {UnitAbilities} from './cards.ts'

export type Protection='divine'|'barrier'
export type CreatureState=UnitAbilities & Readonly<{burn?:number,growth?:number,attackBonus?:number,turnAttack?:number,silenced?:boolean,suppressed?:boolean,freeze?:boolean}>
export type Damage={block?:Protection,armor:number,left:number,hp:number,poison:boolean}
const normal:CreatureState={}

// Identity belongs to a creature, never to the position it occupies in a row.
export class CreatureStates {
  private units=new Map<number,CreatureState>()
  onFreeze?:(id:number)=>void
  onDamage?:(id:number)=>void
  onAuraChange?:()=>void
  readonly protectedHeroes=new Set<number>()
  get(id:number):CreatureState{
    const own=this.units.get(id)??normal
    return this.protectedHeroes.has(id)?{...own,barrier:true}:own
  }
  grant(id:number,state:CreatureState){
    const before=this.units.get(id)
    this.units.set(id,{...before,...state})
    if('growth' in state||'auras' in state&&state.auras!==before?.auras||'aura' in state&&state.aura!==before?.aura)this.onAuraChange?.()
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
  silence(id:number){
    const {armor,taunt,suppressed,aura,auras,growth}=this.get(id)
    this.units.set(id,{silenced:true,armor,suppressed:!!(taunt||suppressed)})
    if(aura||auras?.length||growth)this.onAuraChange?.()
  }
  revive(id:number){
    const {rattle}=this.get(id)
    this.units.delete(id)
    if(rattle)this.grant(id,{rattle})
  }
  clear(){this.units.clear();this.protectedHeroes.clear();this.onAuraChange?.()}
  removeDead(hp:readonly number[]){
    for(const id of this.units.keys())if(!hp[id])this.units.delete(id)
  }
  attack(id:number){
    if(this.get(id).cloak)this.grant(id,{cloak:false})
  }
  protection(id:number,damage:number):Protection|undefined{
    if(damage<=0)return
    const unit=this.get(id)
    if(unit.barrier)return 'barrier'
    if(unit.divine)return 'divine'
  }
  damage(id:number,amount:number,hp:number,source?:number):Damage{
    const block=this.protection(id,amount)
    const before=this.get(id).armor??0
    const armor=block?0:Math.min(before,amount)
    const loss=block?0:amount-armor
    // An already lethal hit needs no second death sequence.
    const poison=!block&&amount>0&&loss<hp&&source!==undefined&&!!this.get(source).poison
    return {block,armor,left:before-armor,hp:loss,poison}
  }
  absorb(id:number,damage?:Damage){
    if(damage?.block==='divine')this.grant(id,{divine:false})
    if(damage?.armor)this.grant(id,{armor:damage.left})
    if(damage&&damage.hp>0)this.onDamage?.(id)
  }
  endTurn(owners:readonly number[]){
    // Both effects expire on either side at the end of the current turn.
    for(const [id,unit] of this.units)if(unit.barrier||unit.turnAttack)this.grant(id,{barrier:false,turnAttack:0})
    for(const id of owners)if(this.get(id).freeze)this.grant(id,{freeze:false})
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
