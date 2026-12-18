import {hasSurvivor} from '../domain/effects/filters.ts'
import {candidate} from './targets.ts'
import type {Match} from './match.ts'
import {grantArmor} from './recipe.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {SimpleRattle} from '../domain/cards.ts'

type Fallen={id:number,ally:boolean,slot:number}
type Trigger=Fallen & {effect:SimpleRattle,places:number,lane:number,start:number,to?:number,loss?:Damage,done?:boolean}
type Context=Pick<Match,'hand'|'duel'|'drawCards'|'arena'|'states'|'history'|'justSummoned'|'random'> & {onFallen?:(ally:boolean)=>void}
export const pulseDuration=1050,impactAt=370
const stagger=180,riseDuration=1180

// Ages sort oldest first. Stable ties retain active row, then opposing row, left to right.
export class Aftermath {
  readonly rows:number[][]
  readonly triggers:Trigger[]=[]
  readonly returns:Fallen[]=[]
  readonly tokens=new Map<number,number>()
  readonly deaths=new Map<number,number>()
  private reserved=[0,0]
  private riseAt=110
  private elapsed=0
  private restored=false
  constructor(ctx:Context,rows:number[][],ages=new Map<number,number>()){
    this.rows=rows
    const fallen=rows.flatMap((row,side)=>row.map((id,i)=>({id,ally:side===0,slot:i+1})))
      .filter(unit=>!ctx.arena.shown[unit.id])
    fallen.sort((a,b)=>(ages.get(b.id)??0)-(ages.get(a.id)??0))
    for(const unit of fallen)this.enqueue(ctx,unit,0)
  }
  private enqueue({arena,states,onFallen}:Context,unit:Fallen,earliest:number){
    onFallen?.(unit.ally)
    const {rattle,rebirth}=states.get(unit.id)
    const side=unit.ally?0:1
    let room=7-arena.row(side).length-this.reserved[side]
    const actions=typeof rattle==='object'&&rattle.kind==='sequence'?rattle.actions:rattle?[rattle]:[]
    // Evaluate once per block against survivors of this death wave.
    let survivors:ReturnType<typeof candidate>[]|undefined
    const pending=actions.flatMap<SimpleRattle>(action=>{
      if(typeof action==='number'||action.kind!=='conditional')return [action]
      survivors??=[arena.ownHero,arena.enemyHero,...arena.row(0),...arena.row(1)]
        .filter(id=>arena.shown[id]>0).map(id=>candidate({arena,states},id))
      return hasSurvivor(action.test,survivors,unit.ally)?action.actions:[]
    })
    for(const effect of pending){
      const start=Math.max(earliest,(this.triggers.at(-1)?.start??-stagger)+stagger)
      const places=typeof effect==='object'&&effect.kind==='summon'?Math.min(room,effect.count):0
      this.reserved[side]+=places
      room-=places
      this.triggers.push({...unit,effect,places,start,lane:0})
      this.riseAt=start+pulseDuration
    }
    if(rebirth&&room>0){
      this.returns.push(unit)
      this.reserved[side]++
    }
  }
  get active(){return !!(this.triggers.length||this.returns.length)}
  get age(){return this.elapsed}
  get revealing(){return this.restored&&this.tokens.size>0}
  rise(id:number){
    return this.restored&&this.returns.some(unit=>unit.id===id)?Math.min(1,(this.elapsed-this.riseAt)/riseDuration):undefined
  }
  anchor(id:number){
    while(this.tokens.has(id))id=this.tokens.get(id)!
    return id
  }
  spawn(id:number){
    return this.revealing&&this.tokens.has(id)?Math.min(1,(this.elapsed-this.riseAt)/620):undefined
  }
  private fire(ctx:Context,trigger:Trigger,onImpact?:(loss:Damage,to:number)=>void){
    const {arena,states,history,justSummoned}=ctx
    const {id,effect,ally,slot,start}=trigger
    trigger.done=true
    if(typeof effect==='object'&&effect.kind==='returnSelf'){
      const card=arena.card(id)
      const hand=ally?ctx.hand:ctx.duel?.rival.hand
      if(!card||!hand)return
      const before=hand.cards.length
      hand.add(card)
      history.step(card.name+(hand.cards.length>before?' · возврат в руку':' · рука заполнена'))
      return
    }
    if(typeof effect==='object'&&effect.kind==='hero'){
      const {action,amount}=effect.step
      const name=arena.card(id)?.name??'Предсмертный хрип'
      if(action==='armor')grantArmor(ctx,name,ally,amount)
      else history.heal(ally,arena.healHero(ally?arena.ownHero:arena.enemyHero,amount),name)
      return
    }
    if(typeof effect==='object'&&effect.kind==='draw'){
      ctx.drawCards(effect.step,ally,arena.card(id)?.name??'Предсмертный хрип')
      return
    }
    if(typeof effect==='object'&&effect.kind==='summon'){
      const {card}=effect,count=trigger.places
      let anchor=id,placed=0
      this.reserved[ally?0:1]-=count
      for(let i=0;i<count;i++){
        const token=arena.spawnAfter(anchor,card)
        if(token===undefined)break
        if(card.abilities)states.grant(token,card.abilities)
        if(ally)justSummoned.add(token)
        this.tokens.set(token,id)
        anchor=token
        placed++
      }
      history.tokens(ally,slot,card.name,placed,effect.count)
      return
    }
    const side=ally?1:0,hero=ally?arena.enemyHero:arena.ownHero
    const candidates=[...arena.row(side),hero]
    const to=typeof effect==='number'?hero:candidates[Math.floor(ctx.random()*candidates.length)]
    trigger.lane=this.triggers.filter(t=>t.to===to).length
    trigger.to=to
    const loss=trigger.loss=states.damage(to,typeof effect==='number'?effect:effect.damage,arena.shown[to])
    const targetSlot=arena.hero(to)?undefined:arena.row(side).indexOf(to)+1
    states.absorb(to,loss)
    arena.hurt(to,loss.hp)
    history.rattle(ally,slot,loss,targetSlot)
    onImpact?.(loss,to)
    if(targetSlot&&!arena.shown[to]){
      const at=start+impactAt
      this.deaths.set(to,at)
      this.riseAt=Math.max(this.riseAt,at+500)
      this.enqueue(ctx,{id:to,ally:!ally,slot:targetSlot},at+500)
    }
  }
  advance(ctx:Context,dt:number,onImpact?:(loss:Damage,to:number)=>void){
    if(ctx.arena.paused)return false
    this.elapsed+=dt
    const {arena,states,history,justSummoned}=ctx
    for(const trigger of this.triggers){
      if(!trigger.done&&this.elapsed>=trigger.start+impactAt&&!arena.closed)this.fire(ctx,trigger,onImpact)
    }
    if(this.elapsed<this.riseAt)return false
    if(arena.closed||(!this.returns.length&&!this.tokens.size))return true
    if(!this.restored){
      this.restored=true
      for(const {id,ally,slot} of this.returns){
        states.revive(id)
        arena.revive(id)
        const innate=arena.card(id)?.abilities
        if(innate?.auras)states.grant(id,{auras:innate.auras})
        else if(innate?.aura)states.grant(id,{aura:innate.aura})
        if(ally)justSummoned.add(id)
        history.rebirth(ally,slot)
      }
    }
    return this.elapsed>=this.riseAt+(this.returns.length?riseDuration:620)
  }
}
