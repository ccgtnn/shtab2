export type CastState={rows:number[][],name:string,cost:number,frost?:boolean}
import {frostTail} from '../animation/frost.ts'
import type {Arena,Hit} from '../animation/arena.ts'
import {Chains} from '../animation/chains.ts'
import {Fire} from '../animation/fire.ts'
import {fireTiming} from '../animation/firePath.ts'
import {Magic,spells} from '../animation/magic.ts'
import {lifetime} from '../animation/thunder.ts'
import {presets} from '../animation/presets.ts'
import type {CardSpell} from '../domain/cards.ts'
import type {Circle} from '../scene/aim.ts'

const baseDamage={
  silence:1,bolt:spells.bolt.damage,judgment:spells.judgment.damage,tempest:spells.tempest.damage,
  fireball:4,spark:spells.spark.damage,chain:2,meteor:fireTiming.meteor.damage
}
export function spellDamage(kind:CardSpell,bonus:number){
  return baseDamage[kind]+bonus
}
export function spellText(kind:CardSpell,bonus:number){
  const value=spellDamage(kind,bonus)+' ед. урона'
  const extra=bonus?' (+'+bonus+' от отрядов)':''
  switch(kind){
    case 'silence':return bonus?'Немота, затем 1 ед. урона. Бонус других отрядов сохраняется. Сейчас до '+spellDamage(kind,bonus)+' ед.':'Накладывает немоту на выбранное существо, затем наносит ему 1 ед. урона.'
    case 'tempest':return 'Наносит '+value+' каждому вражескому отряду'+extra+'.'
    case 'chain':return 'Наносит по '+value+' цели и ещё максимум 4 случайным врагам'+extra+'.'
    default:return 'Наносит '+value+' выбранному врагу'+extra+'.'
  }
}
function sample<K extends CardSpell>(spell:K,name:string,cost:number){
  return {spell,name,cost,description:spellText(spell,0)}
}
export const samples={
  silence:sample('silence','Шок грибницы',1),
  bolt:sample('bolt','Молния',3),
  judgment:sample('judgment','Кара небесная',5),
  tempest:sample('tempest','Гроза',6),
  fireball:sample('fireball','Огненная сфера',4),
  spark:sample('spark','Разряд',1),
  chain:sample('chain','Цепная молния',6),
  meteor:sample('meteor','Метеорит',6),
} as const

type Field={points:Circle[]}
type Contact={hit:Hit,age:number}

// One arena clock. Keep contact ages after Arena retires its shorter hit tracks.
export class BattleSpells {
  remainder=0
  readonly fallenAge=new Map<number,number>()
  readonly fire=new Fire()
  readonly magic=new Magic()
  readonly chains:Chains
  readonly contacts=new Map<number,Contact>()
  private arena:Arena
  private field:Field
  constructor(arena:Arena,field:Field){
    this.arena=arena
    this.field=field
    this.chains=new Chains(arena,field,crypto.getRandomValues(new Uint32Array(1))[0])
  }
  get pending(){
    return this.fire.shots.some(shot=>!shot.impact)||this.magic.pending.length>0||this.chains.active
  }
  clear(){
    this.fire.clear()
    this.magic.clear()
    this.chains.clear()
    this.contacts.clear()
  }
  start(kind:CardSpell,to:number,bonus=0){
    const damage=spellDamage(kind,bonus)
    const {arena,field}=this
    const params=presets.medium
    if(kind==='silence'){
      const source=arena.ownHero
      return !!arena.pulse(to,{silence:true,kind:'bolt',chain:0,index:0,origin:field.points[source],
        damage,neighbors:[],storm:{source,power:1,spell:'spark',count:1}},
        {...params,dash:160,sparks:0,shake:0,recoil:.07})
    }
    if(kind==='tempest')return to===-1&&this.magic.start(arena,field.points,kind,to,1,params,undefined,damage)
    if(!arena.canTarget(to))return false
    switch(kind){
      case 'fireball':
      case 'meteor':
        return this.fire.start(arena,field.points,kind,to,1,params,undefined,damage)
      case 'bolt':
      case 'judgment':
      case 'spark':return this.magic.start(arena,field.points,kind,to,1,params,undefined,damage)
      case 'chain':return this.chains.start('lightning',120,params,undefined,1,to,undefined,damage)!==undefined
      default:return false
    }
  }
  advance(dt:number,frame:{width:number,height:number},contact:(hit:Hit)=>void){
    const {arena,fire,magic,chains,contacts}=this
    const dtBefore=dt
    while(dt>0){
      const step=chains.boundary(magic.boundary(fire.boundary(dt,arena),arena))
      for(const effect of contacts.values())effect.age+=step
      for(const hit of arena.advance(step)){
        contacts.set(hit.to,{hit,age:hit.elapsed-hit.times.contact})
        contact(hit)
      }
      fire.advance(step,arena,this.field.points,frame)
      magic.advance(step,arena,this.field.points)
      chains.advance(step)
      dt-=step
    }
    if(fire.shots.length||magic.pending.length||chains.active||arena.tracks.length)return false
    this.remainder=dtBefore
    for(const {age,hit} of contacts.values()){
      const pulse=hit.pulse!
      const extra=age-(pulse.frost?frostTail:Math.max(510,lifetime(pulse.index,pulse.storm?.spell)))
      if(extra<0)return false
      this.remainder=Math.min(this.remainder,extra)
    }
    this.fallenAge.clear()
    for(const [id,contact] of contacts)if(!arena.shown[id])this.fallenAge.set(id,Math.round(contact.age*1000))
    contacts.clear()
    return true
  }
}
