import {enter} from './reinforcement.ts'
import {recruit,resolveHunt} from './hunt.ts'
import {dealLoss} from './loss.ts'
import {launchFrost,freezeGroup} from './frostGroup.ts'
import {offerCards} from './cardChoice.ts'
import {copyCards} from './cardCopy.ts'
import {applyGroup} from './groupStats.ts'
import {resolveDestroy} from './destruction.ts'
import {createUnits} from './creation.ts'
import {burnGroup} from './burning.ts'
import {directedCry,targetText} from '../domain/effects/filters.ts'
import {automaticHit,describe} from '../domain/effects/runtime.ts'
import {areaHit,launchHits} from './area.ts'
import type {Match} from './match.ts'
import {grantArmor} from './recipe.ts'
import {plan} from '../domain/effects/plan.ts'
import type {CastState} from './spells.ts'
import {Ice,iceBurstMs,shardPreset} from '../animation/ice.ts'
import type {Arena} from '../animation/arena.ts'
import type {ArenaSummon} from '../animation/arenaSummon.ts'
import type {Battlecry,Creature,Hand} from '../domain/cards.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'
import type {AttackTurn} from './attacks.ts'
import type {BattleHistory} from './history.ts'
import {Frost} from '../animation/frost.ts'
import {accepts,eligible,candidate} from './targets.ts'

type Context={
  arena:Arena,states:CreatureStates,attacks:AttackTurn,history:BattleHistory,play:ArenaSummon,hand:Hand,
}

type Targeted=Extract<Battlecry,{target:string}>
type ChoiceRule={
  intent:'harmful'|'beneficial',prompt:string,
  legal:(g:Context,id:number,cry:Targeted)=>boolean,
  execute:(cries:Battlecries,g:Context,source:number,to:number,cry:Targeted)=>void
}
const choices:Record<Targeted['kind'],ChoiceRule>={
  heal:{
    intent:'beneficial',prompt:'Выбери цель лечения',
    legal:()=>true,
    execute:(_cries,g,_source,to,cry)=>{
      if(cry.kind!=='heal')return
      const amount=g.arena.heal(to,cry.amount)
      g.history.cry(cry.kind,label(g,to),amount)
    }
  },
  boost:{
    intent:'beneficial',prompt:'Кому усилить атаку?',
    legal:()=>true,
    execute:(cries,g,_source,to,cry)=>{
      if(cry.kind!=='boost')return
      g.states.boost(to,cry.amount)
      g.history.cry(cry.kind,label(g,to),cry.amount)
      cries.gain={to,kind:'buff',amount:cry.amount,age:0}
    }
  },
  destroy:{
    intent:'harmful',prompt:'Кого уничтожить?',
    legal:(g,id,cry)=>cry.kind==='destroy'&&!g.states.get(id).barrier&&g.arena.power(id)>=cry.minimum,
    execute:(cries,g,_source,to)=>cries.destroy(g,[to])
  },
  freeze:{
    intent:'harmful',prompt:'Выбери цель заморозки',
    legal:(g,id)=>g.states.canFreeze(id),
    execute:(cries,_g,source,to)=>cries.freezeFrom(source,to)
  }
}

export function cryChoice(card:Creature){
  const hit=directedCry(card.recipe)
  if(hit&&'action' in hit&&hit.action==='reinforce')return {intent:'harmful' as const,
    target:hit.mode==='shatter'?'character' as const:'creature' as const,hit,
    prompt:hit.mode==='shatter'?'Чью броню разрушить?':'Кому поменять атаку и здоровье?'}
  if(hit&&'action' in hit&&hit.action==='hunt')return {intent:'harmful' as const,target:'creature' as const,hit,prompt:hit.mode==='mark'?'Кого отметить?':'Выберите отмеченную цель'}
  if(hit&&'action' in hit&&hit.action==='destroy')return {intent:'harmful' as const,target:'creature' as const,hit,prompt:'Кого уничтожить?'}
  if(hit&&'action' in hit&&hit.action==='buffUnit')return {intent:'beneficial' as const,target:'creature' as const,hit,prompt:'Кого усилить?'}
  if(hit&&'action' in hit&&hit.action==='create')return {intent:'beneficial' as const,target:'creature' as const,hit,prompt:'Кого скопировать?'}
  if(hit&&'part' in hit)return {intent:'beneficial' as const,target:'creature' as const,hit,
    prompt:hit.action==='copyStats'?'Чьи характеристики скопировать?':'С кого снять модификаторы?'}
  if(hit)return {intent:'harmful' as const,prompt:hit.filter?.health==='wounded'?
    'Урон '+targetText(hit):'Выбери цель урона',
    target:hit.target==='chosenUnit'?'creature' as const:'character' as const,hit}
  const cry=card.battlecry
  if(cry&&'target' in cry)return {...choices[cry.kind],target:cry.target}
}

export function acceptsCry(g:Context,card:Creature,id:number){
  const choice=cryChoice(card)
  if(!choice||!accepts(g,choice.target,id))return false
  if(!eligible(g,id,card.recipe))return false
  if('hit' in choice)return true
  const cry=card.battlecry
  return !!cry&&'target' in cry&&choice.legal(g,id,cry)
}

export function cryTargets(g:Context,card:Creature){
  if(!cryChoice(card))return []
  const {arena}=g
  return [...arena.row(0),...arena.row(1),arena.ownHero,arena.enemyHero]
    .filter(id=>acceptsCry(g,card,id))
}

function commitCry(g:Context,to:number){
  const pending=g.play.preview
  if(!pending||g.play.arrival||!acceptsCry(g,pending.card,to))return
  const {card,slot,id}=pending
  const cry=directedCry(card.recipe)??card.battlecry
  if(!cry||!('target' in cry))return
  const chosen=candidate(g,to)
  const source=g.hand.summon(id,unit=>unit===card?g.arena.insert(unit,slot):undefined)
  if(source===undefined)return
  g.play.preview=undefined
  return {source,card,cry,chosen,to}
}

function label(g:Context,to:number){
  const {arena}=g
  const ally=arena.friendly(to)||to===arena.ownHero
  return arena.hero(to)?ally?'наш герой':'герой соперника':
    (ally?'союзник':'враг')+' №'+(arena.row(ally?0:1).indexOf(to)+1)
}

// Same impact, damage, protection and death pipeline as row spells, without spell power.
function frostWave({frost,origin}:Battlecries,g:Context,damage:number){
  const {arena}=g
  const rows=[arena.row(0),arena.row(1)]
  if(!launchFrost(arena,frost,origin,rows[1],'wave',()=>damage))return
  return {rows,name:'Боевой клич',cost:0,frost:true}
}

type Automatic=Exclude<Battlecry,Targeted>
const automatic:Record<Automatic['kind'],(cries:Battlecries,g:Context,id:number,cry:Automatic)=>CastState|undefined>={
  frostWave:(cries,g,_id,cry)=>frostWave(cries,g,cry.damage)
}

export class Battlecries {
  gain?:{to:number,kind:'buff'|'heal',amount:number,age:number}
  death?:{ids:number[],rows:number[][],age:number}
  destroy(g:Context,ids:number[],spell=false){
    this.death={ids,rows:[g.arena.row(0),g.arena.row(1)],age:0}
    for(const id of ids){
      if(spell)g.history.step('Заклинание · '+label(g,id)+' · уничтожение')
      else g.history.cry('destroy',label(g,id))
    }
    for(const id of ids){
      g.arena.destroy(id)
      this.onDestroy?.(id)
    }
  }
  onDestroy?:(id:number)=>void
  landing?:number
  cue?:{id:number,age:number}
  private iceSpell?:{name:string,cost:number}
  freezeFrom(source:number,to:number,spell?:{name:string,cost:number}){
    const {variant,intensity,flightMs}=shardPreset
    this.iceSpell=spell
    this.ice.launch(source,to,variant,intensity/100,flightMs)
  }
  readonly ice=new Ice()
  readonly frost=new Frost()
  readonly origin={x:0,y:0,r:0}
  get pending(){return !!this.death||this.landing!==undefined||this.ice.flying}
  reset(){this.iceSpell=undefined;this.gain=this.death=undefined;this.frost.reset();this.landing=this.cue=this.ice.shot=undefined}
  advance(g:Context,dt:number){
    if(g.arena.paused)return
    if(this.gain&&(this.gain.age+=dt)>=950)this.gain=undefined
    if(this.death)this.death.age+=dt
    this.frost.advance(dt,g.arena)
    if(this.ice.shot)this.ice.advance(dt,g.arena,to=>{
      if(g.states.freeze(to))g.history.freeze(label(g,to),this.iceSpell)
      this.ice.onContact?.(to)
    },iceBurstMs)
    // 1.05 seconds at the slowest supported workshop speed (25%).
    if(this.cue&&(this.cue.age+=dt)>=4200)this.cue=undefined
  }
  choose(g:Match,to:number,register:(id:number,card:Creature)=>void){
    const play=commitCry(g,to)
    if(!play)return false
    register(play.source,play.card)
    this.cue={id:play.source,age:0}
    const cast=this.entry(g,play.source,play)
    if('action' in play.cry||'if' in play.cry)return cast??true
    choices[play.cry.kind].execute(this,g,play.source,to,play.cry)
    return true
  }
  private entry(g:Match,id:number,choice?:{to:number,chosen:ReturnType<typeof candidate>}){
    const card=g.arena.card(id)
    if(card?.recipe&&!g.states.get(id).silenced){
      let anchor:number|undefined=id
      for(const cmd of plan(card.recipe,'enter',{chosen:choice?.chosen,enemyUnits:g.arena.row(1).length})){
        this.cue={id,age:0}
        if(cmd.action==='reinforce')enter(g,id,cmd.mode,choice?.to)
        if(cmd.action==='chargeWith'&&g.arena.row(0).some(other=>other!==id&&g.arena.card(other)?.tribe===cmd.tribe)){
          g.states.grant(id,{charge:true})
          g.arena.spent.delete(id)
        }
        if(cmd.action==='recruit')anchor=recruit(g,cmd,anchor??id)
        if(cmd.action==='hunt'&&choice)return resolveHunt(g,cmd,id,choice.to,choice.chosen.power)
        if(cmd.action==='selfHit')dealLoss(g,g.arena.ownHero,cmd.amount,card.name)
        if(g.arena.closed)break
        if(cmd.action==='playSecret')g.secrets.fromDeck(g)
        if(cmd.action==='combo'){
          const owner=g.arena.ownHero,count=g.plays.before(owner,id)
          if(!count)continue
          if(cmd.mode==='draw')g.drawCards({action:'draw',target:'deck',amount:cmd.amount},true,card.name)
          else{
            const n=cmd.amount*(cmd.mode==='perCard'?count:1)
            g.states.modify([id],{action:'groupStats',target:'allUnits',attack:n,health:n,duration:'board'},owner)
            this.gain={to:id,amount:n,kind:'buff',age:0}
            g.onAbility?.({event:'combo',card,id,count})
            g.history.step(card.name+' · +'+n+'/+'+n)
          }
        }
        if(cmd.action==='schoolPrice'){
          g.schoolPrices.add(g.arena.ownHero,cmd)
          g.history.step(card.name+' · '+describe(cmd))
        }
        if(cmd.action==='freezeGroup'&&freezeGroup(g,cmd))return {rows:[g.arena.row(0),g.arena.row(1)],name:'Боевой клич',cost:0,frost:true}
        if(cmd.action==='chooseCard')offerCards(g,cmd,id)
        if(cmd.action==='copyCards')copyCards(g,cmd,true,id)
        if(cmd.action==='buffUnit'&&choice){
          g.states.modify([choice.to],{action:'groupStats',target:'allUnits',attack:cmd.amount,health:cmd.amount,duration:'board'},g.arena.ownHero)
          this.gain={to:choice.to,amount:cmd.amount,kind:'buff',age:0}
          g.history.step(card.name+' · '+label(g,choice.to)+' +'+cmd.amount+'/+'+cmd.amount)
        }
        if(cmd.action==='groupStats')applyGroup(g,cmd,id)
        if(cmd.action==='destroy')resolveDestroy(g,cmd,id,choice?.to)
        if(cmd.action==='create')anchor=createUnits(g,cmd,true,anchor,choice?.to)
        if('part' in cmd&&choice){
          const {chosen,to}=choice
          if(cmd.action==='copyStats'){
            g.states.grant(id,{
              ...(cmd.part!=='health'?{copiedAttack:chosen.power}:{}),
              ...(cmd.part!=='attack'?{copiedHealth:chosen.hp}:{})
            })
          }else g.states.cleanse(to,cmd.part,g.arena.card(to)?.abilities)
          g.history.step(card.name+' · '+describe(cmd)+' · '+label(g,to))
        }
        if(cmd.action==='burn')g.history.step(card.name+' · горение +'+burnGroup(g,cmd.target,cmd.amount))
        if(cmd.action==='draw')g.drawCards(cmd,true,card.name)
        if(cmd.action==='damage'){
          const cast=automaticHit(cmd)?areaHit(g,id,cmd):choice&&launchHits(g,id,[choice.to],cmd.amount)
          if(cast)return {rows:[g.arena.row(0),g.arena.row(1)],name:'Боевой клич',cost:0}
        }
        if(cmd.action==='armor')grantArmor(g,card.name,true,cmd.amount)
        if(cmd.action!=='heal'||cmd.target!=='ownHero')continue
        choices.heal.execute(this,g,id,g.arena.ownHero,{kind:'heal',target:'character',amount:cmd.amount})
      }
    }
  }
  land(g:Match){
    const id=this.landing
    this.landing=undefined
    if(id===undefined)return
    const entry=this.entry(g,id)
    if(entry)return entry
    const card=g.arena.card(id)
    const cry=card?.battlecry
    if(!cry||'target' in cry)return
    const cast=automatic[cry.kind](this,g,id,cry)
    if(cast)this.cue={id,age:0}
    return cast
  }
}
