import {battlePoison} from './poison.ts'
import type {CreatureStates,Damage} from '../domain/creatureStates.ts'
import type {Creature} from '../domain/cards.ts'
import { presets, timing, type Impact } from './presets.ts'
import { creatures, type Material } from './material.ts'
import type {Circle} from '../scene/aim.ts'
import type {Storm} from './thunder.ts'
export type Pulse={
  silence?:boolean,storm?:Storm,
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
  private defense?:Pick<CreatureStates,'damage'|'absorb'|'silence'>
  constructor(count:number,defense?:Pick<CreatureStates,'damage'|'absorb'|'silence'>){
    this.defense=defense
    this.reset(count)
  }
  reset(count=this.count,wounded:number[]=[]){
    this.powers=[]
    this.paused=false
    this.tracks=[]
    this.spent.clear()
    this.count=count
    this.summoned.clear()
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
  availableHealing(id:number,amount:number){
    if(!this.hero(id)||!this.hp[id]||amount<=0)return 0
    return Math.min(amount,Math.max(0,this.heroMax[id===this.ownHero?0:1]-this.hp[id]))
  }
  healHero(id:number,amount:number){
    const restored=this.availableHealing(id,amount)
    if(!restored)return 0
    this.hp[id]+=restored
    this.shown[id]=this.hp[id]
    return restored
  }
  hurtHero(id:number,damage:number){
    if(this.hero(id))this.shown[id]=this.hp[id]=Math.max(0,this.hp[id]-damage)
  }
  revive(id:number){
    if(this.hero(id)||this.shown[id]!==0)return
    this.shown[id]=this.hp[id]=1
    if(this.friendly(id))this.spent.add(id)
  }
  row(side:0|1){
    return this.rows[side].filter(id=>this.shown[id]>0)
  }
  friendly(id:number){return this.rows[0].includes(id)}
  hero(id:number){return id===this.enemyHero||id===this.ownHero}
  card(id:number){return this.summoned.get(id)}
  power(id:number){return this.card(id)?.attack??this.powers[id]??(this.friendly(id)?2:1)}
  canInsert(slot:number){
    const n=this.row(0).length
    return !this.paused&&!this.closed&&n<7&&Number.isInteger(slot)&&slot>=0&&slot<=n
  }
  insert(card:Creature,slot:number,readyOnArrival=false){
    if(!this.canInsert(slot))return
    const id=this.hp.length
    const next=this.row(0)[slot]
    const row=this.rows[0]
    row.splice(next===undefined?row.length:row.indexOf(next),0,id)
    this.hp.push(card.health)
    this.baseHP.push(card.health)
    this.shown.push(card.health)
    this.summoned.set(id,card)
    if(!readyOnArrival)this.spent.add(id)
    return id
  }
  busy(id:number){
    return this.tracks.some(t=>t.elapsed<t.times.release && (t.from===id||t.to===id))
  }
  ready(id:number){
    return this.hp[id]>0 && !this.spent.has(id) && !this.busy(id)
  }
  get enemyHero(){return 2*this.count}
  get ownHero(){return this.enemyHero+1}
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
  attack(from:number,to:number,params:Impact=presets.medium,override?:Material){
    if(!this.friendly(from)||!this.ready(from)||!this.canTarget(to))return false
    const hero=to===this.enemyHero
    const damage=this.power(from),retaliation=hero?0:this.power(to)
    const direct=this.defense?.damage(to,damage,this.hp[to],hero?undefined:from)
    const reply=this.defense?.damage(from,retaliation,this.hp[from],to)
    const counter=reply?.hp??retaliation
    const times=timing(params)
    if(direct?.poison||reply?.poison)times.release=times.end=times.contact+battlePoison.end
    const material=override??(hero?'flesh':creatures[to%creatures.length].material)
    this.spent.add(from)
    this.hp[from]=Math.max(0,this.hp[from]-counter)
    this.hp[to]=Math.max(0,this.hp[to]-(direct?.hp??damage))
    this.tracks.push({material:direct?.block?'shield':material,direct,reply,counter,from,to,elapsed:0,params:{...params},times})
    return true
  }
  pulse(to:number,pulse:Pulse,settings:Impact,override?:Material){
    if(pulse.silence){
      if(!this.defense||this.closed||this.paused||this.hero(to)||this.busy(to)||
        !(this.friendly(to)?this.shown[to]>0:this.canTarget(to)))return
    }else if(!this.canTarget(to))return
    const material=override??(to===this.enemyHero?'flesh':creatures[to%creatures.length].material)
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
        contacts.push(track)
      }
      if((track.direct?.poison||track.reply?.poison)&&track.elapsed>=contact+battlePoison.zero){
        if(track.direct?.poison)this.shown[track.to]=this.hp[track.to]=0
        if(track.reply?.poison)this.shown[track.from]=this.hp[track.from]=0
      }
    }
    this.tracks=this.tracks.filter(t=>t.elapsed<t.times.end)
    return contacts
  }
}
