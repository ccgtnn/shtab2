import {boarding,conditionBonus,spores,trait} from './reinforcement.ts'
import {coin} from '../release/coin.ts'
import {activatePower,heroPower,powerCost,powerTargets} from './heroPower.ts'
import {Restorations} from '../animation/restoration.ts'
import {ArmorGains} from '../animation/armorGains.ts'
import {Quests} from './quests.ts'
import {Secrets,secretStep} from './secrets.ts'
import {SchoolPrices} from './schoolPrices.ts'
import {BattleGear} from './equipment.ts'
import {deckFaction} from '../domain/effects/factionFilter.ts'
import {Decisions} from './cardChoice.ts'
import {PlayHistory} from './playHistory.ts'
import {afterPayment,blockedSpell} from './spellActions.ts'
import type {GraveEntry} from '../domain/effects/graveyard.ts'
import {bindPrices} from './handEffects.ts'
import {tickBurn} from './burning.ts'
import {reserveFor,fatigue,drawEffect} from './draw.ts'
import type {DrawStep} from '../domain/effects/model.ts'
import {Reactions} from './reactions.ts'
import {launchRecipe} from './recipe.ts'
import {Duel,Player} from '../domain/duel.ts'
import {Battlecries,cryTargets} from './battlecry.ts'
import {lifeDelay} from '../animation/lifeTiming.ts'
import {drain,type Healing} from './lifesteal.ts'
import {AttackTurn} from './attacks.ts'
import {Aftermath} from './aftermath.ts'
import {CreatureStates,type Damage} from '../domain/creatureStates.ts'
import {startStrike,type Strike} from './strike.ts'
import type {Snapshot} from '../animation/route.ts'
import {BattleSpells,type CastState} from './spells.ts'
import {Arena,type Hit} from '../animation/arena.ts'
import {ArenaSummon} from '../animation/arenaSummon.ts'
import {handPreview} from '../animation/handLayout.ts'
import {HandMotion} from '../animation/hand.ts'
import {BattleFormation} from './formation.ts'
import {BattleHistory} from './history.ts'
import {accepts,spellEligible,spellTarget} from './targets.ts'
import {Hand,type Card,type CardInstance,type Creature,type CardSpell} from '../domain/cards.ts'
import type {Board,Options} from './layout.ts'

const stats=[4,6,2,5,3,7,1].map((health,i)=>({health,attack:[3,5,2,4,1,5,1][i]}))
export type AbilityEvent=
  |{event:'cast',card:Card,id:number,count:number,returned?:CardInstance}
  |{event:'combo'|'draw',card:Card,id:number,count:number}

// Session state is independent of the two saved layout profiles.
export class Match {
  onAbility?:(e:AbilityEvent)=>void
  random=()=>Math.random()
  readonly states=new CreatureStates()
  readonly arena=new Arena(0,this.states)
  private frame={width:0,height:0}
  private castState?:CastState
  get casting(){return !!this.castState}
  get fire(){return this.spells.fire}
  get shot(){return this.fire.shots[0]}
  readonly motion=new HandMotion(handPreview)
  private formation=new BattleFormation(this.arena)
  readonly field=this.formation.field
  readonly spells=new BattleSpells(this.arena,this.field)
  aftermath?:Aftermath
  strike?:Strike
  private options?:Options
  private reflow=false
  readonly play=new ArenaSummon(this.arena,this.field,this.motion)
  gear=new BattleGear()
  readonly attacks=new AttackTurn()
  readonly entrances=new Map<number,number>()
  readonly justSummoned=this.attacks.summoned
  hand=new Hand()
  private trialOpponent=new Hand()
  trialDeck?:readonly Card[]
  get opposingHand(){return this.duel?.rival.hand??this.trialOpponent}
  rowChanged(){this.reflow=true;this.syncSummoned()}
  enemyTurn=false
  readonly history=new BattleHistory()
  get log(){return this.history.lines()}
  readonly library:readonly Card[]
  readonly deck:readonly Card[]
  private readonly lifeSpeed:number
  readonly reactions=new Reactions()
  readonly restorations=new Restorations()
  readonly guards=new ArmorGains()
  constructor(deck:readonly Card[],lifeSpeed=100,library:readonly Card[]=[]){
    this.lifeSpeed=lifeSpeed
    this.deck=deck
    this.library=library
    const {arena,reactions}=this
    arena.equipmentPower=id=>this.gear.power(this,id)+conditionBonus(this,id)
    arena.conditionalHealth=id=>trait(arena.card(id))==='awaken'?conditionBonus(this,id):0
    const owner=(id:number)=>arena.friendly(id)?arena.ownHero:arena.enemyHero
    this.states.onShieldLost=id=>{
      if(!arena.hero(id))reactions.emit(this,'shieldLost',owner(id),id)
    }
    this.states.onDamage=id=>reactions.emit(this,'selfDamaged',owner(id),id)
    this.states.onFreeze=id=>{
      if(!arena.friendly(id)&&id!==arena.ownHero)reactions.emit(this,'freezeEnemy',arena.ownHero,id)
    }
    arena.onPlaced=(id,hero,card)=>{
      reactions.placed(id,hero,card)
      this.quests.placed(this,hero,card)
      reactions.emit(this,'summoned',hero,id,undefined,card)
    }
    arena.onHeroHurt=(id,hp,loss)=>{
      this.secrets.trigger(this,id,hp)
      if(id===(this.enemyTurn?arena.enemyHero:arena.ownHero))
        reactions.emit(this,'heroDamaged',id,id,undefined,undefined,loss)
    }
    arena.onRestore=(id,n)=>this.restorations.add(id,n)
    arena.onUnitHeal=(id,n)=>reactions.emit(this,'allyHealed',owner(id),id,'none',undefined,n)
    arena.onFullHeal=id=>reactions.emit(this,'allyFull',owner(id),id)
    this.reset()
  }
  readonly cries=new Battlecries()
  get visibleHand(){
    const p=this.play.preview
    return p?this.hand.cards.filter(c=>c.id!==p.id):this.hand.cards
  }
  get choosing(){return this.play.arrival?undefined:this.play.preview}
  duel?:Duel
  startDuel(first:readonly Card[],second:readonly Card[],shuffle=this.random,homes?:ConstructorParameters<typeof Duel>[3]){
    this.prepareDuel(first,second,shuffle,homes)
    this.duel!.players[1].hand.add({...coin})
    this.beginTurn(this.duel!)
  }
  prepareDuel(first:readonly Card[],second:readonly Card[],shuffle:()=>number,homes?:ConstructorParameters<typeof Duel>[3]){
    this.clearSession()
    this.arena.setupRows(0,0,stats,30)
    this.duel=new Duel([first,second],shuffle,seat=>this.arena.discountFor(seat),homes)
    for(const player of this.duel.players)bindPrices(this,player.hand)
  }
  readonly decisions=new Decisions()
  get player(){return this.duel?.active??this.reserve}
  readonly schoolPrices=new SchoolPrices()
  readonly quests=new Quests()
  readonly secrets=new Secrets(owner=>!!this.quests.get(owner))
  readonly plays=new PlayHistory()
  readonly played=this.plays.entries
  private reserve?:Player
  factionFor(ally:boolean){
    if(this.duel)return (ally?this.duel.active:this.duel.rival).faction
    return deckFaction(ally?this.deck:this.trialDeck??[])
  }
  deckFor(ally:boolean){
    if(this.duel)return (ally?this.duel.active:this.duel.rival).deckSnapshot()
    return ally?this.reserve?.deckSnapshot()??[]:this.trialDeck??[]
  }
  prepareReserve(){this.reserve=reserveFor(this)}
  drawCards(step:DrawStep,ally:boolean,name:string){
    const player=this.duel?(ally?this.duel.active:this.duel.rival):this.reserve
    if(player)drawEffect(this,player,step,ally,name)
  }
  private beginTurn(duel:Duel){
    const player=duel.active
    this.hand=player.hand
    const draw=player.begin()
    this.states.onAuraChange?.()
    duel.draw=draw
    const id=this.arena.ownHero
    const loss=draw==='fatigue'?fatigue(this,player,id):0
    this.history.turn(duel.turn,player.seat,draw,loss)
    this.startEffects(0)
  }
  private startEffects(side:0|1){
    if(this.arena.closed)return
    this.states.beginTurn(side?this.arena.enemyHero:this.arena.ownHero)
    const rows=tickBurn(this,side)
    if(rows)this.settle(rows,0)
    this.reactions.emit(this,'turnStart',side?this.arena.enemyHero:this.arena.ownHero)
  }
  readonly graveyard:GraveEntry[]=[]
  powerHeal?:Healing
  usePower(to=-1){
    if(!powerTargets(this).includes(to))return false
    this.finishTail()
    if(!activatePower(this,to))return false
    const power=heroPower(this.duel!.active.faction)!
    if(power.kind==='damage'||power.kind==='shoot')this.castState={name:power.name,cost:powerCost,rows:[this.arena.row(0),this.arena.row(1)]}
    return true
  }
  private clearSession(){
    this.powerHeal=undefined
    this.gear=new BattleGear()
    this.decisions.clear()
    this.schoolPrices.clear()
    this.quests.clear()
    this.secrets.clear()
    this.plays.reset()
    this.graveyard.length=0
    this.reserve=undefined
    this.trialDeck=undefined
    this.duel=undefined
    this.enemyTurn=false
    this.history.clear()
    this.entrances.clear()
    this.reactions.reset()
    this.restorations.clear()
    this.guards.clear()
    this.aftermath=undefined
    this.cries.reset()
    this.states.clear()
    this.attacks.reset()
    this.spells.clear()
    this.castState=undefined
    this.play.reset()
    this.field.cancelMotion()
    this.strike=undefined
    this.reflow=false
  }
  reset(count=4,hand=10,foe=7){
    this.clearSession()
    this.arena.setupRows(count,foe,stats,24)
    this.states.grant(this.arena.ownHero,{armor:4})
    this.hand=new Hand(()=>this.arena.spellDiscount)
    bindPrices(this,this.hand)
    this.trialOpponent=new Hand()
    this.hand.setMana(6)
    this.deck.slice(0,hand).forEach(c=>this.hand.add(c))
    this.prepareReserve()
  }
  // Once every live actor is released, a new command may replace cosmetic tails.
  // Death and reflow still own the slots until the formation becomes stable.
  get resolving(){
    if(this.secrets.pending||this.decisions.pending||this.castState?.resume||this.play.preview||this.cries.pending||this.aftermath||this.strike?.healing)return true
    const rows=this.castState?.rows??this.strike?.rows
    if(!rows)return false
    if(this.arena.closed||rows.some(row=>row.some(id=>!this.arena.shown[id])))return true
    return this.spells.pending||this.arena.tracks.some(h=>h.elapsed<h.times.release)
  }
  private finishTail(){
    if(!this.casting&&!this.strike&&!this.arena.tracks.length)return
    this.cries.frost.reset()
    this.spells.clear()
    this.arena.tracks=[]
    this.castState=this.strike=undefined
  }
  get needsLayout(){return this.reflow||this.arena.closed}
  get locked(){return this.resolving||this.reflow||this.field.moving||this.arena.closed}
  ids(side:0|1){
    if(this.aftermath?.revealing)return this.arena.row(side)
    const row=this.cries.death?.rows[side]??this.aftermath?.rows[side]??this.castState?.rows[side]??this.strike?.rows[side]??this.arena.row(side)
    const p=this.play.preview
    if(!side&&p)row.splice(p.slot,0,p.source)
    return row
  }
  readiness(id:number){
    const s=this.arena.effective(id)
    if(this.arena.hero(id))return this.attacks.heroReady(id,s,this.arena.power(id))?'ready':'normal'
    if(this.attacks.tired(id,s))return 'tired'
    if(this.arena.spent.has(id)||!this.attacks.remaining(id,s))return 'spent'
    if(!this.arena.power(id)||s.freeze||this.attacks.unitsOnly(id,s)&&!this.arena.row(1).some(to=>accepts(this,'attack',to,id)))return 'normal'
    return 'ready'
  }
  private syncAttack(id:number){
    if(this.attacks.remaining(id,this.arena.effective(id)))this.arena.spent.delete(id)
    else this.arena.spent.add(id)
  }
  private syncSummoned(){
    for(const id of this.justSummoned)if(this.arena.shown[id])this.syncAttack(id)
  }
  canAttack(id:number){
    return !this.enemyTurn&&!this.locked&&!this.play.active&&(this.arena.friendly(id)||id===this.arena.ownHero)&&this.arena.ready(id)&&this.readiness(id)==='ready'
  }
  attack(from:number,to:number,snapshot?:Snapshot){
    if(!this.canAttack(from)||!this.options||!accepts(this,'attack',to,from))return false
    this.finishTail()
    const target=this.secrets.intercept(this,from,to)
    if(target!==undefined)this.strike=startStrike(this.arena,this.field.points,from,target,this.options,snapshot,target!==to&&this.arena.friendly(target))
    if(target===undefined||this.strike){
      this.states.attack(from)
      this.attacks.record(from)
      this.syncAttack(from)
    }
    return target===undefined||!!this.strike
  }
  equip(id:number){
    const card=this.hand.cards.find(item=>item.id===id)?.card
    if(card?.kind!=='weapon'||this.reason(id)||this.play.active)return false
    this.finishTail()
    const paid=this.hand.equip(id)
    if(!paid)return false
    this.motion.consume(id)
    this.gear.play(this,paid.card,paid.price)
    this.plays.record(this,card)
    return true
  }
  get spellPower(){
    return this.arena.row(0).reduce((total,id)=>total+(this.states.get(id).spellPower??0),0)
  }
  spellBonus(kind:CardSpell,target?:number){
    // The target loses its passive before the damage step. Predict without mutating aim.
    if(kind==='silence'&&target!==undefined&&this.arena.friendly(target)&&this.arena.shown[target]){
      return this.spellPower-(this.states.get(target).spellPower??0)
    }
    return this.spellPower
  }
  cast(id:number,to=-1){
    const spell=this.hand.spell(id)
    const card=this.hand.cards.find(item=>item.id===id)?.card
    if(!spell||card?.kind!=='spell'||this.reason(id)||this.play.active||!accepts(this,spellTarget(spell,card.recipe),to)||!spellEligible(this,to,card.recipe))return false
    this.finishTail()
    const cost=this.hand.cost(card)
    const resolve=afterPayment(this,card,to,cost)
    if(!this.hand.play(id,kind=>resolve?true:card.recipe?launchRecipe(this,card.recipe,to,kind,card.name,cost)
      :this.spells.start(kind,to,this.spellBonus(kind,to),card.damage)))return false
    const remaining=this.hand.cards.length
    const charges=this.schoolPrices.paid(this.arena.ownHero,card)
    const name=secretStep(card)?'Секрет':card.name
    if(charges.length)this.history.step(name+' · цена по школе · осталось применений: '+charges.join(', '))
    if(resolve){
      this.history.summon({name,cost})
      const continuation=resolve()
      if(continuation)this.castState=continuation
    }else if(!this.cries.ice.flying)this.castState={rows:[this.arena.row(0),this.arena.row(1)],name:card.name,cost,frost:!!this.arena.tracks[0]?.pulse?.frost}
    this.onAbility?.({event:'cast',card,id:to,count:Number(this.plays.has(this,'any')),
      returned:this.hand.cards.length>remaining?this.hand.cards.at(-1):undefined})
    this.plays.record(this,card)
    this.motion.consume(id)
    return true
  }
  readonly onFallen=(ally:boolean,id:number)=>{
    const {ownHero,enemyHero}=this.arena
    spores(this,id)
    this.reactions.emit(this,'allyDeath',ally?ownHero:enemyHero,id,undefined,this.arena.card(id)??undefined)
    this.reactions.emit(this,'enemyDeath',ally?enemyHero:ownHero)
    if(this.states.get(id).marked)this.reactions.emit(this,'markedDeath',ally?enemyHero:ownHero)
  }
  private settle(rows:number[][],dt:number,impact?:(loss:Damage,to:number)=>void){
    const cast=this.castState,hit=this.strike?.hit
    this.castState=this.strike=undefined
    const revealed=this.aftermath?.revealing
    if(!this.aftermath&&rows.some((row,i)=>row.length!==this.arena.row(i?1:0).length)){
      const ages=cast?this.spells.fallenAge:new Map<number,number>()
      // Poison finishes after ordinary lethal damage at the same contact.
      if(hit?.direct?.poison)ages.set(hit.to,-1)
      if(hit?.reply?.poison)ages.set(hit.from,-1)
      const next=new Aftermath(this,rows,ages)
      if(next.active)this.aftermath=next
    }
    const done=!this.aftermath||this.aftermath.advance(this,dt,impact)
    if(!done&&(!this.aftermath?.revealing||revealed))return false
    if(!revealed)this.reflow ||= rows.some((ids,i)=>{
      const live=this.arena.row(i?1:0)
      return ids.length!==live.length||ids.some((id,j)=>id!==live[j])
    })
    if(done){
      this.aftermath=undefined
      this.states.removeDead(this.arena.shown)
      this.syncSummoned()
    }
    return true
  }
  advance(dt:number,sound?:(hit:Hit,contact:boolean)=>void,impact?:(loss:Damage,to:number)=>void,heal?:(event:Healing)=>void):boolean{
    if(this.arena.paused||this.decisions.pending)return false
    if(this.powerHeal){heal?.(this.powerHeal);this.powerHeal=undefined}
    this.restorations.advance(dt)
    this.guards.advance(dt)
    for(const [id,age] of this.entrances){
      if(age+dt>=620||!this.arena.shown[id])this.entrances.delete(id)
      else this.entrances.set(id,age+dt)
    }
    this.cries.advance(this,dt)
    const death=this.cries.death
    if(death){
      if(death.age<500)return false
      this.cries.death=undefined
      return this.settle(death.rows,death.age-500,impact)
    }
    if(this.cries.landing!==undefined&&!this.play.arrival){
      this.castState=this.cries.land(this)
      return this.reflow
    }
    if(this.aftermath)return this.settle(this.aftermath.rows,dt,impact)
    const cast=this.castState
    if(cast){
      const done=this.spells.advance(dt,this.frame,hit=>{
        sound?.(hit,true)
        if(hit.pulse?.silence&&this.arena.friendly(hit.to)){
          if(!this.attacks.remaining(hit.to,this.arena.effective(hit.to)))this.arena.spent.add(hit.to)
          this.syncSummoned()
        }
        if(cast.frost&&this.arena.shown[hit.to])this.states.freeze(hit.to)
        this.history.spell(cast,hit,this.arena.enemyHero)
      })
      if(done&&cast.frost)this.cries.frost.reset()
      if(done&&cast.resume?.()){
        const remaining=this.spells.remainder
        return remaining>0&&this.advance(remaining,sound,impact,heal)
      }
      return done&&this.settle(cast.rows,this.spells.remainder,impact)
    }
    if(!this.strike){
      if(this.secrets.pending&&!this.play.active&&!this.cries.pending)this.castState=this.secrets.next(this)
      return this.reflow
    }
    const strike=this.strike
    const {hit,rows}=strike
    const fromHP=this.arena.shown[hit.from],toHP=this.arena.shown[hit.to]
    for(const contact of this.arena.advance(dt,h=>sound?.(h,false))){
      sound?.(contact,true)
      this.history.attack(hit,strike.power,this.arena.enemyHero)
      const {ownHero,enemyHero}=this.arena
      if(hit.to===enemyHero&&hit.from!==ownHero&&contact.direct?.hp)
        this.reactions.emit(this,'hitHero',ownHero,hit.from)
      if(hit.from===ownHero&&hit.to!==enemyHero&&!this.arena.friendly(hit.to)&&contact.reply?.hp)
        this.reactions.emit(this,'hitHero',enemyHero,hit.to)
      if(hit.from!==ownHero&&hit.to!==enemyHero){
        if(toHP&&!this.arena.shown[hit.to])this.reactions.emit(this,'killUnit',ownHero,hit.from)
        if(fromHP&&!this.arena.shown[hit.from])this.reactions.emit(this,'killUnit',this.arena.friendly(hit.to)?ownHero:enemyHero,hit.to)
      }
      if(hit.from===this.arena.ownHero){
        this.gear.strike(this,contact,toHP)
        if(!this.arena.closed)boarding(this)
      }
      drain(this.arena,this.states,contact,fromHP,toHP,event=>{
        const arrival=hit.times.contact+lifeDelay(this.lifeSpeed)
        hit.times.release=Math.max(hit.times.release,arrival)
        hit.times.end=Math.max(hit.times.end,arrival)
        const pending=strike.healing??=[]
        pending.push(event)
        heal?.(event)
      })
    }
    if(strike.healing&&hit.elapsed>=hit.times.contact+lifeDelay(this.lifeSpeed)){
      for(const {hero,amount} of strike.healing){
        const restored=this.arena.healHero(hero,amount,'drain')
        if(restored)this.history.heal(hero===this.arena.ownHero,restored)
      }
      strike.healing=undefined
    }
    return hit.elapsed>=hit.times.end&&this.settle(rows,hit.elapsed-hit.times.end,impact)
  }
  turn(){
    if(this.play.active||this.locked)return false
    this.finishTail()
    this.reactions.emit(this,'turnEnd',this.enemyTurn?this.arena.enemyHero:this.arena.ownHero)
    if(this.arena.closed)return true
    this.states.endTurn([...this.arena.row(this.enemyTurn?1:0),this.enemyTurn?this.arena.enemyHero:this.arena.ownHero])
    for(const id of this.arena.returnControl()){
      this.justSummoned.delete(id)
      this.reflow=true
      this.history.step((this.arena.card(id)?.name??'Существо')+' возвращается к владельцу')
    }
    this.gear.endTurn(this.gear.seat(this,!this.enemyTurn))
    this.plays.nextTurn()
    this.reactions.newTurn()
    if(this.duel){
      this.attacks.reset()
      this.arena.passBoard()
      this.duel.turn++
      this.beginTurn(this.duel)
      return true
    }
    this.enemyTurn=!this.enemyTurn
    this.startEffects(this.enemyTurn?1:0)
    if(!this.enemyTurn){
      this.attacks.reset()
      this.arena.spent.clear()
      this.hand.setMana(8)
    }
    return true
  }
  reason(id:number){
    if(this.decisions.pending)return 'Завершите выбор карты'
    const card=this.hand.cards.find(c=>c.id===id)?.card
    if(this.secrets.pending||this.aftermath)return 'Срабатывают способности'
    if(this.cries.death)return 'Уничтожение существ'
    if(this.play.preview||this.cries.pending)return 'Боевой клич'
    if(this.arena.closed)return 'Бой завершён'
    if(this.strike&&this.resolving||this.reflow||this.field.moving&&!this.play.drag)return 'Идёт атака'
    if(this.enemyTurn)return 'Ход соперника'
    if(this.casting&&this.resolving)return 'Идёт розыгрыш'
    if(!card)return 'Нет карты'
    if(this.play.arrival)return 'Идёт призыв'
    if(card.kind==='creature'&&!this.arena.canInsert(0))return 'В ряду уже семь отрядов'
    if(card.kind==='spell'){
      const reason=blockedSpell(this,id,card.recipe?.effects[0]?.steps[0])
      if(reason)return reason
    }
    if(card.kind==='spell'&&spellTarget(card.spell,card.recipe)==='row'&&!accepts(this,'row',-1))return 'У соперника нет отрядов'
    if(this.hand.cost(card)>this.hand.mana)return 'Недостаточно маны'
    return ''
  }
  layout(w:number,h:number,s:Options,activeTop=false){
    this.options=s
    const rows=[this.ids(0),this.ids(1)]
    // Death animations retain the old slots until the new summons are revealed.
    const move=this.reflow&&rows.every((row,i)=>{
      const live=this.arena.row(i?1:0)
      return row.length===live.length&&row.every((id,j)=>id===live[j])
    })
    const b=this.formation.layout(w,h,s,rows,activeTop?this.duel!.rival.hand.cards.length:this.visibleHand.length,move,this.aftermath?.tokens,activeTop)
    this.reflow=false
    this.frame={width:w,height:b.hand.field}
    this.fire.resize(this.arena,this.field.points,this.frame)
    Object.assign(this.cries.origin,{x:w/2,y:b.mid,r:b.hero*.7})
    this.play.minY=activeTop?b.top:b.mid
    this.play.maxY=activeTop?b.mid:b.hand.field
    this.play.sync()
    return b
  }
  aim(id:number,p:{x:number,y:number},touch:boolean,b:Board){
    if(this.reason(id))return false
    const ok=this.play.aim(this.hand,id,p,touch,b.hand)
    if(ok)this.finishTail()
    return ok
  }
  drop(p:{x:number,y:number},b:Board){
    const before=this.hand.mana
    const drag=this.play.drag
    const defer=drag?.card.kind==='creature'&&cryTargets(this,drag.card).length>0
    if(!drag||this.reason(drag.id)||(b.activeTop?p.y>=b.mid:p.y<b.mid)||p.y>=b.hand.field||!this.play.drop(this.hand,p,defer)){
      this.play.cancel()
      return false
    }
    const id=this.play.arriving!
    if(!defer){
      const card=this.arena.card(id)!
      this.register(id,card,before-this.hand.mana)
      if(card.battlecry||card.recipe?.effects.some(e=>e.when==='enter'))this.cries.landing=id
    }
    return true
  }
  private register(id:number,card:Creature,cost:number){
    this.justSummoned.add(id)
    const abilities=card.abilities
    if(abilities)this.states.grant(id,abilities)
    this.syncSummoned()
    this.history.summon({name:card.name,cost})
    this.gear.enter(this,card)
    this.plays.record(this,card,id)
  }
  chooseCry(to:number){
    const before=this.hand.mana
    const result=this.cries.choose(this,to,(id,card)=>this.register(id,card,before-this.hand.mana))
    if(typeof result==='object')this.castState=result
    return !!result
  }
  cancelCry(){
    if(!this.choosing)return false
    this.play.preview=undefined
    return true
  }
}
