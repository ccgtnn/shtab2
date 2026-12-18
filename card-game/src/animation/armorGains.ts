// Hero IDs stay stable across handoffs. Sum grants made before the next audio flush.
export class ArmorGains {
  private badges=new Map<number,{amount:number,age:number}>()
  private pending=new Set<number>()
  add(id:number,amount:number){
    if(amount<=0)return
    const prior=this.pending.has(id)?this.badges.get(id)?.amount??0:0
    this.badges.set(id,{amount:prior+amount,age:0})
    this.pending.add(id)
  }
  get(id:number){return this.badges.get(id)}
  takeCue(){
    const play=this.pending.size>0
    this.pending.clear()
    return play
  }
  advance(dt:number){
    for(const [id,badge] of this.badges)if((badge.age+=dt)>=950){
      this.badges.delete(id)
      this.pending.delete(id)
    }
  }
  clear(){this.pending.clear();this.badges.clear()}
}
