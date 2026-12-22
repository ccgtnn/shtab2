import {gainCrystals} from './mana.ts'
import {copyCards} from './cardCopy.ts'
import {fallenCopy,placeCreated} from './creation.ts'
import {printedCreature,returnCard} from './handEffects.ts'
import {hasSurvivor} from '../domain/effects/filters.ts'
import {candidate} from './targets.ts'
import type {Match} from './match.ts'
import {grantArmor} from './recipe.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {SimpleRattle} from '../domain/cards.ts'

type Fallen={id:number,ally:boolean,slot:number}
type MarkReward={kind:'markReward',owner:number,name:string,amount:number}
type Trigger=Fallen & {effect:Exclude<SimpleRattle,{kind:'resurrect'}>|MarkReward,places:number,lane:number,start:number,to?:number,recipient?:number,loss?:Damage,done?:boolean}
type Context=Pick<Match,'duel'|'player'|'library'|'factionFor'|'played'|'deckFor'|'graveyard'|'hand'|'opposingHand'|'drawCards'|'arena'|'states'|'history'|'guards'|'justSummoned'|'random'> & {onFallen?:(ally:boolean,id:number)=>void}
export const pulseDuration=1050,impactAt=370
const stagger=180,riseDuration=1180

// Ages sort oldest first. Stable ties retain active row, then opposing row, left to right.
export class Aftermath {
  readonly rows:number[][]
  readonly triggers:Trigger[]=[]
  readonly returns:Fallen[]=[]
  readonly tokens=new Map<number,number>()
  readonly deaths=new Map<number,number>()
  private lastSpawn=new Map<number,number>()
  private reserved=[0,0]
  private riseAt=110
  private elapsed=0
  private restored=false
  constructor(ctx:Context,rows:number[][],ages=new Map<number,number>()){
    this.rows=rows
    const fallen=rows.flatMap((row,side)=>row.map((id,i)=>({id,ally:side===0,slot:i+1})))
      .filter(unit=>!ctx.arena.shown[unit.id])
    fallen.sort((a,b)=>(ages.get(b.id)??0)-(ages.get(a.id)??0))
    // Record the entire wave before resolving any death selectors.
    for(const unit of fallen)this.record(ctx,unit)
    for(const unit of fallen)this.enqueue(ctx,unit,0)
  }
  private record({arena,graveyard}:Context,{ally,id}:Fallen){
    arena.forgetControl(id)
    graveyard.push({owner:ally?arena.ownHero:arena.enemyHero,card:{...printedCreature(arena,id)}})
  }
  private enqueue(ctx:Context,unit:Fallen,earliest:number){
    const {arena,states,onFallen}=ctx
    onFallen?.(unit.ally,unit.id)
    const {rattle,rebirth,drawMarks}=states.get(unit.id)
    const side=unit.ally?0:1
    let room=arena.room(side)-this.reserved[side]
    const actions=typeof rattle==='object'&&rattle.kind==='sequence'?rattle.actions:rattle?[rattle]:[]
    // Evaluate once per block against survivors of this death wave.
    let survivors:ReturnType<typeof candidate>[]|undefined
    const pending:(SimpleRattle|MarkReward)[]=actions.flatMap<SimpleRattle>(action=>{
      if(typeof action==='number'||action.kind!=='conditional')return [action]
      survivors??=[arena.ownHero,arena.enemyHero,...arena.row(0),...arena.row(1)]
        .filter(id=>arena.shown[id]>0).map(id=>candidate({arena,states},id))
      return hasSurvivor(action.test,survivors,unit.ally)?action.actions:[]
    })
    // Marks belong to the caster. Queue once, separately from the dying creature's text.
    if(drawMarks?.length){
      states.grant(unit.id,{drawMarks:undefined})
      for(const mark of drawMarks)pending.push({kind:'markReward',...mark})
    }
    for(let effect of pending){
      if(typeof effect==='object'&&effect.kind==='resurrect'){
        const card=fallenCopy(ctx,effect.step,unit.ally)
        if(!card){ctx.history.step('Кладбище · нет подходящих существ');continue}
        effect={kind:'summon',card,count:effect.step.amount}
      }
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
    const {arena,states,history}=ctx
    const {id,effect,ally,slot,start}=trigger
    trigger.done=true
    if(typeof effect==='object'&&effect.kind==='markReward'){
      ctx.drawCards({action:'draw',target:'deck',amount:effect.amount},effect.owner===arena.ownHero,effect.name)
      return
    }
    if(typeof effect==='object'&&effect.kind==='control'){
      const side=ally?0:1
      const pool=arena.row(ally?1:0).filter(to=>!states.get(to).barrier)
      const wounded=effect.step.preferWounded?pool.filter(to=>arena.shown[to]<arena.maxHealth(to)):[]
      const choices=wounded.length?wounded:pool
      if(!choices.length||arena.room(side)<=this.reserved[side]){
        history.step('Захват · '+(!choices.length?'нет подходящих существ':'нет места в ряду'))
        return
      }
      const to=choices[Math.floor(ctx.random()*choices.length)]
      if(arena.takeControl(to,side)){
        trigger.recipient=to
        if(ally)ctx.justSummoned.add(to)
        else ctx.justSummoned.delete(to)
        history.step((arena.card(id)?.name??'Предсмертный хрип')+' · захват '+(arena.card(to)?.name??'существа'))
      }
      return
    }
    if(typeof effect==='object'&&effect.kind==='copyCards'){
      copyCards(ctx,effect.step,ally)
      return
    }
    if(typeof effect==='object'&&effect.kind==='mana')return gainCrystals(ctx,ally,effect.step.amount)
    if(typeof effect==='object'&&effect.kind==='grantShield'){
      const pool=arena.row(ally?0:1)
      if(pool.length){
        const to=pool[Math.floor(ctx.random()*pool.length)]
        states.grant(to,{divine:true})
        trigger.recipient=to
        history.step('Божественный щит · '+(arena.card(to)?.name??'существо №'+(pool.indexOf(to)+1)))
      }
      return
    }
    if(typeof effect==='object'&&effect.kind==='returnSelf'){
      const card=arena.card(id)
      if(card)returnCard(ctx,ally,card)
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
      let anchor=this.lastSpawn.get(id)??id,placed=0
      this.reserved[ally?0:1]-=count
      for(let i=0;i<count;i++){
        const token=placeCreated(ctx,card,ally,anchor)
        if(token===undefined)break
        this.tokens.set(token,id)
        this.lastSpawn.set(id,token)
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
      const fallen={id:to,ally:!ally,slot:targetSlot}
      this.record(ctx,fallen)
      this.enqueue(ctx,fallen,at+500)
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
