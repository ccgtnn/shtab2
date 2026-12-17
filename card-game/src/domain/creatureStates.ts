import type {AttackAbilities} from './cards.ts'

export type Protection='divine'|'barrier'
export type CreatureState=AttackAbilities & Readonly<{lifesteal?:boolean,silenced?:boolean,suppressed?:boolean,rattle?:number,rebirth?:boolean,armor?:number,poison?:boolean,taunt?:boolean,cloak?:boolean,freeze?:boolean,divine?:boolean,barrier?:boolean}>
export type Damage={block?:Protection,armor:number,left:number,hp:number,poison:boolean}
const normal:CreatureState={}

// Identity belongs to a creature, never to the position it occupies in a row.
export class CreatureStates {
  private units=new Map<number,CreatureState>()
  get(id:number){return this.units.get(id)??normal}
  grant(id:number,state:CreatureState){
    this.units.set(id,{...this.get(id),...state})
  }
  canFreeze(id:number){return !this.get(id).barrier}
  freeze(id:number){
    if(!this.canFreeze(id))return false
    this.grant(id,{freeze:true})
    return true
  }
  silence(id:number){
    const {armor,taunt,suppressed}=this.get(id)
    this.units.set(id,{silenced:true,armor,suppressed:!!(taunt||suppressed)})
  }
  revive(id:number){
    const {rattle}=this.get(id)
    this.units.delete(id)
    if(rattle)this.grant(id,{rattle})
  }
  clear(){this.units.clear()}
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
  }
  endTurn(owners:readonly number[]){
    // Barrier lasts through the current turn, even on the opposing side.
    for(const [id,unit] of this.units)if(unit.barrier)this.grant(id,{barrier:false})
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
