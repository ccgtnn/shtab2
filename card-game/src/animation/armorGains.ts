import {armorDuration,landing} from './armorFrame.ts'

// Coalesce simultaneous grants, but play their sound only at touchdown.
export class ArmorGains {
  private badges=new Map<number,{amount:number,age:number}>()
  private cue=false
  add(id:number,amount:number){
    if(amount<=0)return
    const prior=this.badges.get(id)
    this.badges.set(id,{amount:amount+(prior?.age===0?prior.amount:0),age:0})
  }
  get(id:number){return this.badges.get(id)}
  takeCue(){
    const play=this.cue
    this.cue=false
    return play
  }
  advance(dt:number){
    for(const [id,badge] of this.badges){
      if(badge.age<landing&&badge.age+dt>=landing)this.cue=true
      badge.age+=dt
      if(badge.age>=armorDuration)this.badges.delete(id)
    }
  }
  clear(){this.cue=false;this.badges.clear()}
}
