import {total} from '../domain/effects/groupStats.ts'
import {bonuses,none,continuousEffects,adjustHealth} from '../domain/auras.ts'
import {battlePoison} from './poison.ts'
import type {CreatureStates,Damage} from '../domain/creatureStates.ts'
import type {Creature} from '../domain/cards.ts'
import { presets, timing, type Impact } from './presets.ts'
import { creatures, materialFor, type Material } from './material.ts'
import type {Circle} from '../scene/aim.ts'
import type {Storm} from './thunder.ts'
export type Pulse={
  friendlySpell?:boolean,frost?:boolean,silence?:boolean,storm?:Storm,
  chain:number,index:number,kind:'wave'|'bolt'|'blast'|'strike'|'fire',
  origin:Circle,damage:number,neighbors:number[]
}
export type Demo='single'|'triple'|'sequence'|'seven'
export type Hit = {direct?:Damage,reply?:Damage,pulse?:Pulse,material:Material,counter:number,from:number,to:number,elapsed:number,params:Impact,times:ReturnType<typeof timing>}
export class Arena {
  paused=false
  count=0
  tracks:Hit[]=[]
  spent=new Set<number>()
  shown:number[]=[]
  baseHP:number[]=[]
  private heroMax:[number,number]=[30,30]
  private rows:number[][]=[[],[]]
  private summoned=new Map<number,Creature>()
  private hp:number[]=[]
  private powers:number[]=[]
  private defense?:CreatureStates
  constructor(count:number,defense?:CreatureStates){
    this.defense=defense
    if(defense)defense.onAuraChange=()=>this.refreshAuras()
    this.reset(count)
  }
  // Copy a settled board only. Animation tracks and callbacks belong to the new arena.
  copyBoard(source:Arena){
    this.count=source.count
    this.reversed=source.reversed
    this.rows=source.rows.map(row=>row.slice())
    this.hp=source.shown.slice()
    this.shown=source.shown.slice()
    this.baseHP=source.baseHP.slice()
    this.heroMax=[...source.heroMax]
    this.powers=source.powers.slice()
    this.discounts=source.discounts.slice()
    this.spent=new Set(source.spent)
    this.summoned=new Map(source.summoned)
    this.borrowed=new Map(source.borrowed)
    for(const [id,n] of source.healthBonus)this.healthBonus.set(id,n)
    for(const [id,n] of source.healthCopies)this.healthCopies.set(id,n)
  }
  reset(count=this.count,wounded:number[]=[]){
    this.reversed=false
    this.healthBonus.clear()
    this.healthCopies.clear()
    this.discounts=[0,0]
    this.defense?.protectedHeroes.clear()
    this.powers=[]
    this.paused=false
    this.tracks=[]
    this.spent.clear()
    this.count=count
    this.summoned.clear()
    this.borrowed.clear()
    this.rows=[0,1].map(side=>Array.from({length:count},(_,i)=>side*count+i))
    this.hp=Array.from({length:count*2},(_,i)=>i<count?4:i===count?2:5)
    this.heroMax=[30,30]
    this.hp.push(...this.heroMax)
    this.baseHP=this.hp.slice()
    for(const id of wounded)this.hp[id]=id<count?1:2
    this.shown=this.hp.slice()
  }
  // The lab retains its symmetric fixture. The board supplies its own starting stats.
  setupRows(ally:number,foe:number,stats:readonly {attack:number,health:number}[],enemyHP:number){
    this.reset(stats.length)
    for(const side of [0,1] as const){
      this.rows[side].length=side?foe:ally
      this.rows[side].forEach((id,i)=>{
        this.powers[id]=stats[i].attack
        this.hp[id]=stats[i].health
      })
    }
    this.heroMax[1]=enemyHP
    this.hp[this.enemyHero]=enemyHP
    this.shown=this.hp.slice()
    this.baseHP=this.hp.slice()
  }
  // Only the fixture and launch offsets vary. Damage and contacts use normal attacks.
  demo(mode:Demo,params:Impact,override?:Material){
    const n=mode==='single'?(this.count||2):7
    const ids=mode==='triple'||mode==='sequence'?[1,3,5]:[Math.floor(n/2)]
    this.reset(n,ids.map(i=>n+i))
    ids.forEach((i,k)=>{
      this.attack(i,n+i,params,override)
      if(mode==='sequence')this.tracks[k].elapsed=-180*k
    })
  }
  private readonly healthCopies=new Map<number,number>()
  private readonly healthBonus=new Map<number,number>()
  private discounts=[0,0]
  get spellDiscount(){return this.discounts[0]}
  discountFor(seat:0|1){return this.discounts[Number(this.reversed)^seat]}
  maxHealth(id:number){
    if(this.hero(id))return this.heroMax[id===this.ownHero?0:1]
    return Math.max(1,(this.healthCopies.get(id)??this.baseHP[id])+(this.healthBonus.get(id)??0)+
      total(this.defense?.get(id).deltas,'health',-1))
  }
  conditionalHealth?:(id:number)=>number
  swapStats(id:number){
    const states=this.defense
    if(!states||this.hero(id)||!this.shown[id])return
    const attack=this.power(id),health=this.shown[id]
    states.grant(id,{attackOverride:undefined,copiedAttack:undefined,fixedPower:undefined})
    states.modify([id],{action:'groupStats',target:'allUnits',attack:health-this.power(id),
      health:attack-this.maxHealth(id),duration:'board'},this.ownHero)
    this.hp[id]=this.shown[id]=this.maxHealth(id)
  }
  private refreshAuras(){
    const states=this.defense
    if(!states)return
    this.discounts=[0,0]
    states.protectedHeroes.clear()
    for(const side of [0,1] as const){
      const row=this.row(side)
      const effects=continuousEffects(row,states)
      this.discounts[side]+=effects.discount
      this.discounts[1-side]-=effects.tax
      if(effects.immune)states.protectedHeroes.add(side?this.enemyHero:this.ownHero)
      for(const id of row){
        const aura=this.card(id)?.tribe==='void'?effects.spawnHealth(id):0
        const state=states.get(id)
        const bonus=(this.conditionalHealth?.(id)??0)+aura+(bonuses(row,id,this.card(id),states).health??0)+(state.growth??0)+total(state.deltas,'health',1)
        // Penalties cap HP without dealing damage. Removing a cap never triggers healing.
        const penalty=total(state.deltas,'health',-1)
        const prior=this.healthBonus.get(id)??0
        const copied=state.copiedHealth
        if(this.healthCopies.get(id)!==copied){
          if(copied===undefined)this.healthCopies.delete(id)
          else{
            this.healthCopies.set(id,copied)
            this.hp[id]=this.shown[id]=Math.max(1,copied+bonus+penalty)
            this.healthBonus.set(id,bonus)
            continue
          }
        }else if(prior===bonus&&!penalty)continue
        this.healthBonus.set(id,bonus)
        this.hp[id]=adjustHealth(this.hp[id],(copied??this.baseHP[id])+penalty,prior,bonus)
        this.shown[id]=adjustHealth(this.shown[id],(copied??this.baseHP[id])+penalty,prior,bonus)
      }
    }
  }
  availableHealing(id:number,amount:number){
    if(!this.hp[id]||amount<=0)return 0
    return Math.min(amount,Math.max(0,this.maxHealth(id)-this.hp[id]))
  }
  healHero(id:number,amount:number,source:'direct'|'drain'='direct'){return this.hero(id)?this.heal(id,amount,source):0}
  onHeroHurt?:(id:number,hp:number,loss:number)=>void
  onUnitHeal?:(id:number,restored:number)=>void
  onFullHeal?:(id:number)=>void
  onRestore?:(id:number,amount:number)=>void
  heal(id:number,amount:number,source:'direct'|'drain'|'power'='direct'){
    const restored=this.availableHealing(id,amount)
    if(!restored)return 0
    this.hp[id]+=restored
    if(source==='direct')this.onRestore?.(id,restored)
    this.shown[id]=this.hp[id]
    if(!this.hero(id)){
      const full=this.hp[id]===this.maxHealth(id)
      this.onUnitHeal?.(id,restored)
      if(full)this.onFullHeal?.(id)
    }
    return restored
  }
  hurtHero(id:number,damage:number){
    if(this.hero(id))this.hurt(id,damage)
  }
  hurt(id:number,damage:number){
    if(this.hero(id)&&this.defense?.get(id).damageGuard)return
    this.shown[id]=this.hp[id]=Math.max(0,this.hp[id]-damage)
    if(damage>0&&this.hero(id))this.onHeroHurt?.(id,this.shown[id],damage)
    if(!this.shown[id])this.refreshAuras()
  }
  withdraw(id:number){
    const row=this.rows[this.friendly(id)?0:1]
    const index=row.indexOf(id)
    if(index<0||!this.shown[id])return false
    row.splice(index,1)
    this.hp[id]=this.shown[id]=0
    this.spent.delete(id)
    this.healthBonus.delete(id)
    this.healthCopies.delete(id)
    this.borrowed.delete(id)
    this.summoned.delete(id)
    this.refreshAuras()
    return true
  }
  destroy(id:number){
    if(!this.hero(id)&&this.shown[id])this.hurt(id,this.hp[id])
  }
  revive(id:number){
    if(this.hero(id)||this.shown[id]!==0)return
    this.shown[id]=this.hp[id]=1
    this.healthBonus.delete(id)
    this.healthCopies.delete(id)
    this.refreshAuras()
    if(this.friendly(id))this.spent.add(id)
  }
  row(side:0|1){
    return this.rows[side].filter(id=>this.shown[id]>0)
  }
  friendly(id:number){return this.rows[0].includes(id)}
  hero(id:number){return id===this.enemyHero||id===this.ownHero}
  card(id:number){return this.summoned.get(id)}
  bonus(id:number){
    if(!this.defense||this.hero(id)||!this.shown[id])return none
    return bonuses(this.row(this.friendly(id)?0:1),id,this.card(id),this.defense)
  }
  effective(id:number){
    const state=this.defense?.get(id)??{}
    const {charge,rush}=this.bonus(id)
    return charge?{...state,charge:true}:rush?{...state,rush:true}:state
  }
  equipmentPower?:(id:number)=>number
  basePower(id:number){
    if(this.hero(id))return 0
    return this.card(id)?.attack??this.powers[id]??(this.friendly(id)?2:1)
  }
  power(id:number,horizon:'now'|'afterTurn'='now'){
    const unit=this.defense?.get(id)
    const current=horizon==='now'
    if(current&&unit?.attackOverride)return unit.attackOverride.from==='hp'?this.shown[id]:this.maxHealth(id)
    const deltas=current?unit?.deltas:unit?.deltas?.filter(d=>d.duration!=='turn')
    return Math.max(0,(unit?.copiedAttack??unit?.fixedPower?.value??this.basePower(id))+(unit?.attackBonus??0)+(current?unit?.turnAttack??0:0)+
      total(deltas,'attack')+this.bonus(id).attack+(this.equipmentPower?.(id)??0))
  }
  // Temporary control reserves the original slot until the turn ends or the unit leaves play.
  private borrowed=new Map<number,number>()
  get hasBorrowed(){return this.borrowed.size>0}
  room(side:0|1){
    let free=7-this.row(side).length
    if(side===1)for(const id of this.borrowed.keys())if(this.shown[id])free--
    return free
  }
  forgetControl(id:number){this.borrowed.delete(id)}
  takeControl(id:number,side:0|1,temporary=false,ready=false){
    const from=this.rows[side?0:1],index=from.indexOf(id)
    if(index<0||!this.shown[id]||this.closed||temporary&&side!==0||
      this.room(side)+(this.borrowed.has(id)?1:0)<=0)return false
    if(temporary)this.borrowed.set(id,index)
    else this.borrowed.delete(id)
    from.splice(index,1)
    this.rows[side].push(id)
    if(side===1||ready)this.spent.delete(id)
    else this.spent.add(id)
    this.refreshAuras()
    return true
  }
  returnControl(){
    const returned:number[]=[]
    for(const [id,index] of [...this.borrowed].reverse()){
      const at=this.rows[0].indexOf(id)
      if(at<0||!this.shown[id])continue
      this.rows[0].splice(at,1)
      this.rows[1].splice(index,0,id)
      this.spent.delete(id)
      returned.push(id)
    }
    this.borrowed.clear()
    if(returned.length)this.refreshAuras()
    return returned
  }
  canInsert(slot:number){
    const n=this.row(0).length
    return !this.paused&&!this.closed&&n<7&&Number.isInteger(slot)&&slot>=0&&slot<=n
  }
  insert(card:Creature,slot:number,readyOnArrival=false){
    if(!this.canInsert(slot))return
    const next=this.row(0)[slot]
    const row=this.rows[0]
    return this.place(card,row,next===undefined?row.length:row.indexOf(next),readyOnArrival)
  }
  spawnOpposite(card:Creature){
    if(this.paused||this.closed||!this.room(1))return
    return this.place(card,this.rows[1],this.rows[1].length,true)
  }
  // Dead units stay in the internal row as anchors until every trigger has resolved.
  spawnAfter(source:number,card:Creature){
    const side=this.friendly(source)?0:1,row=this.rows[side],index=row.indexOf(source)
    if(index<0||this.paused||this.closed||this.room(side)<=0)return
    return this.place(card,row,index+1,!!side||!!card.abilities?.rush||!!card.abilities?.charge)
  }
  onPlaced?:(id:number,owner:number,card:Creature)=>void
  private place(card:Creature,row:number[],at:number,readyOnArrival:boolean){
    const id=this.hp.length
    row.splice(at,0,id)
    this.hp.push(card.health)
    this.baseHP.push(card.health)
    this.shown.push(card.health)
    this.summoned.set(id,card)
    this.onPlaced?.(id,this.friendly(id)?this.ownHero:this.enemyHero,card)
    this.refreshAuras()
    if(!readyOnArrival)this.spent.add(id)
    return id
  }
  busy(id:number){
    return this.tracks.some(t=>t.elapsed<t.times.release && (t.from===id||t.to===id))
  }
  ready(id:number){
    return this.hp[id]>0 && !this.spent.has(id) && !this.busy(id)
  }
  private reversed=false
  // Local play always faces the active player. Object IDs and damage stay fixed.
  passBoard(){
    this.rows.reverse()
    this.discounts.reverse()
    this.reversed=!this.reversed
    this.spent.clear()
  }
  get enemyHero(){return 2*this.count+Number(this.reversed)}
  get ownHero(){return 2*this.count+Number(!this.reversed)}
  get finished(){return this.shown[this.enemyHero]===0 || this.shown[this.ownHero]===0}
  get roundOver(){
    return !this.finished && !this.tracks.length && this.row(0).every(id=>this.spent.has(id))
  }
  nextRound(){
    if(this.roundOver && !this.paused)this.spent.clear()
  }
  get closed(){return !this.hp[this.enemyHero] || !this.hp[this.ownHero]}
  canTarget(id:number){
    return !this.paused && !this.closed &&
      (this.rows[1].includes(id)||id===this.enemyHero) && this.ready(id)
  }
  attack(from:number,to:number,params:Impact=presets.medium,override?:Material,redirect=false){
    const valid=redirect?!this.closed&&!this.paused&&to!==from&&this.row(0).includes(to)&&!this.busy(to):this.canTarget(to)
    if((!this.friendly(from)&&from!==this.ownHero)||!this.ready(from)||!valid)return false
    const hero=to===this.enemyHero
    const damage=this.power(from),retaliation=hero?0:this.power(to)
    if(damage<=0)return false
    const direct=this.defense?.damage(to,damage,this.hp[to],hero?undefined:from)
    const reply=this.defense?.damage(from,retaliation,this.hp[from],this.hero(from)?undefined:to)
    const counter=reply?.hp??retaliation
    const times=timing(params)
    if(direct?.poison||reply?.poison)times.release=times.end=times.contact+battlePoison.end
    const target=this.card(to)
    const material=override??(hero?'flesh':target?materialFor(target.art,target.material):creatures[to%creatures.length].material)
    this.spent.add(from)
    this.hp[from]=Math.max(0,this.hp[from]-counter)
    this.hp[to]=Math.max(0,this.hp[to]-(direct?.hp??damage))
    this.tracks.push({material:direct?.block?'shield':material,direct,reply,counter,from,to,elapsed:0,params:{...params},times})
    return true
  }
  pulse(to:number,pulse:Pulse,settings:Impact,override?:Material){
    if(pulse.friendlySpell){
      if(this.closed||this.paused||this.busy(to)||!this.shown[to]||!(this.friendly(to)||to===this.ownHero))return
    }else if(pulse.silence){
      if(!this.defense||this.closed||this.paused||this.hero(to)||this.busy(to)||
        !(this.friendly(to)?this.shown[to]>0:this.canTarget(to)))return
    }else if(!this.canTarget(to))return
    const target=this.card(to)
    const material=override??(this.hero(to)?'flesh':target?materialFor(target.art,target.material):creatures[to%creatures.length].material)
    const group=pulse.kind==='wave'||pulse.kind==='blast'
    const params={...settings,windup:1,recovery:Math.min(165,settings.recovery),
      sparks:Math.min(group?8:16,settings.sparks),shake:settings.shake*(group ? .12:.35)}
    if(pulse.storm?.spell==='spark'){
      params.stop=10
      params.recovery=96
    }
    const contact=params.dash, bounce=contact+params.stop
    const times={contact,bounce,release:bounce+params.recovery,end:contact+335}
    const hit:Hit={from:-1,to,pulse,counter:0,elapsed:0,material,params,times}
    this.tracks.push(hit)
    return hit
  }
  advance(dt:number,onDash?:(track:Hit)=>void){
    const contacts:Hit[]=[]
    let casualties=false
    if(this.paused||dt<=0)return contacts
    // Capture one pre-contact row for simultaneous neighbor effects.
    const row=this.tracks.some(h=>h.pulse && h.elapsed<h.times.contact &&
      h.elapsed+dt>=h.times.contact)?this.row(1):[]
    for(const track of this.tracks){
      const before=track.elapsed
      track.elapsed+=dt
      const {contact}=track.times
      if(!track.pulse && before<track.params.windup && track.elapsed>=track.params.windup && track.elapsed<contact)
        onDash?.(track)
      if(before<contact && track.elapsed>=contact){
        if(track.pulse){
          const i=row.indexOf(track.to)
          track.pulse.neighbors=i<0?[]:[row[i-1],row[i+1]].filter(id=>id!==undefined)
          if(track.pulse.silence)this.defense?.silence(track.to)
          track.direct=this.defense?.damage(track.to,track.pulse.damage,this.hp[track.to])
          this.hp[track.to]=Math.max(0,this.hp[track.to]-(track.direct?.hp??track.pulse.damage))
        }else this.shown[track.from]=this.hp[track.from]
        // Strike HP is reserved on launch. Protection stays visible until contact.
        this.defense?.absorb(track.to,track.direct)
        if(track.reply)this.defense?.absorb(track.from,track.reply)
        this.shown[track.to]=this.hp[track.to]
        if(track.direct?.hp&&this.hero(track.to))this.onHeroHurt?.(track.to,this.shown[track.to],track.direct.hp)
        if(track.reply?.hp&&this.hero(track.from))this.onHeroHurt?.(track.from,this.shown[track.from],track.reply.hp)
        casualties||=!this.shown[track.to]||(!track.pulse&&!this.shown[track.from])
        contacts.push(track)
      }
      if((track.direct?.poison||track.reply?.poison)&&track.elapsed>=contact+battlePoison.zero){
        casualties=true
        if(track.direct?.poison)this.shown[track.to]=this.hp[track.to]=0
        if(track.reply?.poison)this.shown[track.from]=this.hp[track.from]=0
      }
    }
    if(casualties)this.refreshAuras()
    this.tracks=this.tracks.filter(t=>t.elapsed<t.times.end)
    return contacts
  }
}
