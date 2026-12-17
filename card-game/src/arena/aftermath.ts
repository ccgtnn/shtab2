import type {Arena} from '../animation/arena.ts'
import type {CreatureStates,Damage} from '../domain/creatureStates.ts'
import type {BattleHistory} from './history.ts'

type Fallen={id:number,ally:boolean,slot:number}
type Trigger=Fallen & {lane:number,start:number,to:number,amount:number,loss?:Damage}
type Context={arena:Arena,states:CreatureStates,history:BattleHistory,justSummoned:Set<number>}
export const pulseDuration=1050,impactAt=370
const stagger=180,riseDuration=1180

// Resolve one set of simultaneous deaths against its original row positions.
// The first row belongs to the active player in the current manual battle.
export class Aftermath {
  readonly rows:number[][]
  readonly triggers:Trigger[]=[]
  readonly returns:Fallen[]=[]
  private riseAt:number
  private elapsed=0
  private restored=false
  constructor({arena,states}:Context,rows:number[][]){
    this.rows=rows
    rows.forEach((row,side)=>row.forEach((id,i)=>{
      if(arena.shown[id])return
      const {rattle,rebirth}=states.get(id)
      const unit={id,ally:side===0,slot:i+1}
      if(rattle){
        const to=unit.ally?arena.enemyHero:arena.ownHero
        const lane=this.triggers.filter(trigger=>trigger.to===to).length
        this.triggers.push({...unit,amount:rattle,start:this.triggers.length*stagger,to,lane})
      }
      if(rebirth)this.returns.push(unit)
    }))
    this.riseAt=this.triggers.length?pulseDuration+(this.triggers.length-1)*stagger:110
  }
  get active(){return !!(this.triggers.length||this.returns.length)}
  get age(){return this.elapsed}
  rise(id:number){
    return this.restored&&this.returns.some(unit=>unit.id===id)?Math.min(1,(this.elapsed-this.riseAt)/riseDuration):undefined
  }
  advance(ctx:Context,dt:number,onImpact?:(loss:Damage)=>void){
    this.elapsed+=dt
    const {arena,states,history,justSummoned}=ctx
    for(const trigger of this.triggers){
      if(trigger.loss||this.elapsed<trigger.start+impactAt)continue
      const {to,amount,ally,slot}=trigger
      trigger.loss=states.damage(to,amount,arena.shown[to])
      states.absorb(to,trigger.loss)
      arena.hurtHero(to,trigger.loss.hp)
      history.rattle(ally,slot,trigger.loss)
      onImpact?.(trigger.loss)
    }
    if(this.elapsed<this.riseAt)return false
    if(!this.returns.length||arena.closed)return true
    if(!this.restored){
      this.restored=true
      for(const {id,ally,slot} of this.returns){
        arena.revive(id)
        states.revive(id)
        if(ally)justSummoned.add(id)
        history.rebirth(ally,slot)
      }
    }
    return this.elapsed>=this.riseAt+riseDuration
  }
}
