import type {CreatureState} from '../domain/creatureStates.ts'

// Count successful commands, not animation contacts or retaliations.
export class AttackTurn {
  readonly summoned=new Set<number>()
  private used=new Map<number,number>()
  copyTurn(source:AttackTurn){
    this.used=new Map(source.used)
    for(const id of source.summoned)this.summoned.add(id)
  }
  reset(){
    this.summoned.clear()
    this.used.clear()
  }
  record(id:number){this.used.set(id,(this.used.get(id)??0)+1)}
  heroReady(id:number,state:CreatureState,power:number){
    return power>0&&!state.freeze&&!this.used.has(id)
  }
  tired(id:number,s:CreatureState){
    return this.summoned.has(id)&&!s.charge&&!s.rush
  }
  unitsOnly(id:number,s:CreatureState){
    return this.summoned.has(id)&&!!s.rush&&!s.charge
  }
  remaining(id:number,s:CreatureState){
    if(this.tired(id,s))return 0
    return Math.max(0,(s.windfury?2:1)-Number(!!s.skipAttack)-(this.used.get(id)??0))
  }
}
