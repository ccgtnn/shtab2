import type {Seat} from '../duel.ts'
import type {Damage} from '../creatureStates.ts'

export type Weapon=Readonly<{cardId:string,name?:string,recipe?:import('../cards.ts').Card['recipe'],attack:number,durability:number}>
type Slot=Readonly<{weapon:Weapon,remaining:number,trophyUsed?:true}>
type BreakReason='attack'|'replacement'|'effect'
type Broken=Readonly<{seat:Seat,weapon:Weapon,reason:BreakReason}>

// Damage.hp is the uncapped loss after protection and armor.
export function heroHit(target:'hero'|'creature',before:number,damage:Damage){
  const kill=target==='creature'&&before>0&&damage.hp>=before
  return {kill,excess:kill?damage.hp-before:0}
}

// Stable seats survive board reversal. Never mutate the card shared by copies.
export class Equipment {
  private slots=new Map<Seat,Slot>()
  protected copySlots(source:Equipment){this.slots=new Map(source.slots)}
  slot(seat:Seat){return this.slots.get(seat)}

  private destroy(seat:Seat,reason:BreakReason):Broken|undefined{
    const old=this.slot(seat)
    if(!old)return
    this.slots.delete(seat)
    return {seat,weapon:old.weapon,reason}
  }

  equip(seat:Seat,weapon:Weapon){
    if(!Number.isSafeInteger(weapon.durability)||weapon.durability<1||
       !Number.isSafeInteger(weapon.attack)||weapon.attack<0)throw new RangeError('Invalid weapon stats')
    const broken=this.destroy(seat,'replacement')
    this.slots.set(seat,{weapon,remaining:weapon.durability})
    return broken
  }

  improve(seat:Seat){
    const slot=this.slot(seat)
    if(!slot)return
    const w=slot.weapon
    this.slots.set(seat,{...slot,remaining:slot.remaining+1,weapon:{...w,attack:w.attack+1,durability:w.durability+1}})
  }
  sharpen(seat:Seat,amount:number){
    const old=this.slot(seat)
    if(old&&Number.isSafeInteger(amount)&&amount>0)
      this.slots.set(seat,{...old,weapon:{...old.weapon,attack:old.weapon.attack+amount}})
  }
  change(seat:Seat,delta:number){
    if(!Number.isSafeInteger(delta))throw new RangeError('Invalid durability change')
    const old=this.slot(seat)
    if(!old||!delta)return
    const remaining=Math.min(old.weapon.durability,old.remaining+delta)
    if(remaining<=0)return this.destroy(seat,'effect')
    this.slots.set(seat,{...old,remaining})
  }

  // Resolve once for an accepted strike, before dispatching its reactions.
  contact(seat:Seat,hit:ReturnType<typeof heroHit>,repair=0){
    const old=this.slot(seat)
    let broken:Broken|undefined
    if(old){
      if(hit.kill&&repair>0&&!old.trophyUsed){
        const remaining=Math.min(old.weapon.durability,old.remaining-1+repair)
        this.slots.set(seat,{...old,remaining,trophyUsed:true})
      }else if(old.remaining===1)broken=this.destroy(seat,'attack')
      else this.change(seat,-1)
    }
    return {seat,weapon:old?.weapon,...hit,broken}
  }
}
