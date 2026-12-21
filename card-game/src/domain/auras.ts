import type {Creature,AuraTarget,UnitAbilities,Aura} from './cards.ts'
import type {CreatureStates} from './creatureStates.ts'

export type Bonus=Readonly<{attack:number,charge:boolean,health?:number,rush?:true}>
export const none:Bonus={attack:0,charge:false}

const empty:readonly Aura[]=[]
export function activeAuras(s:UnitAbilities){
  return s.auras??(s.aura?[s.aura]:empty)
}

function receives(card:Creature|undefined,target:AuraTarget='beast'){
  return target==='all'||card?.tribe===target
}

// Only committed, living units enter the ordered row. A recipient's silence
// removes its own text but never changes its tribe or an external effect.
export function bonuses(row:readonly number[],id:number,card:Creature|undefined,states:Pick<CreatureStates,'get'>):Bonus{
  const at=row.indexOf(id)
  if(at<0)return none
  let attack=0,charge=false,health=0,rush=false
  for(let i=0;i<row.length;i++){
    for(const aura of activeAuras(states.get(row[i]))){
      if(aura.kind==='neighbors'){
        if(Math.abs(at-i)===1)attack+=aura.attack
      }else if(aura.kind==='void'){
        if(at!==i&&card?.tribe==='void')attack+=aura.attack
      }else if(aura.kind==='beastCharge'&&(at!==i||aura.self!==false)&&receives(card,aura.target))charge=true
      else if(aura.kind==='otherBeasts'&&(at!==i||aura.self)&&receives(card,aura.target)){
        attack+=aura.attack
        health+=aura.health??0
        rush||=!!aura.rush
      }
    }
  }
  return attack||charge?{attack,charge,...(health?{health}:{}),...(rush?{rush:true as const}:{})}:none
}

// Recalculate once per side after a group of simultaneous hits, before deathrattles.
export function continuousEffects(row:readonly number[],states:Pick<CreatureStates,'get'>){
  let health=0,discount=0,tax=0,immune=false
  for(const id of row)for(const aura of activeAuras(states.get(id))){
    if(aura.kind==='void'){
      health+=aura.health
      immune=true
    }
    if(aura.kind==='tax')tax+=aura.amount
    if(aura.kind==='discount')discount+=aura.amount
  }
  return {discount,tax,immune,spawnHealth(id:number){
    let bonus=health
    for(const own of activeAuras(states.get(id)))if(own.kind==='void')bonus-=own.health
    return bonus
  }}
}

// A new bonus raises HP once. Removal clamps it without inflicting damage.
export function adjustHealth(hp:number,base:number,prior:number,bonus:number){
  return hp?Math.min(Math.max(1,base+bonus),hp+Math.max(0,bonus-prior)):0
}

// Side is relative to the aura source, independently of whose turn it is.
export function effectFactor(rows:readonly number[][],states:Pick<CreatureStates,'get'>,
  effect:import('./effects/modifiers.ts').Multiplier['effect'],recipient:0|1){
  let factor=1
  rows.forEach((row,side)=>{
    for(const id of row)for(const a of activeAuras(states.get(id))){
      if(a.kind!=='multiply'||a.effect!==effect)continue
      if(a.side==='either'||(a.side==='ally')===(side===recipient))factor=Math.min(Number.MAX_SAFE_INTEGER,factor*a.factor)
    }
  })
  return factor
}
