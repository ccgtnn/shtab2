import {presets,timing} from './presets.ts'

export type Stats={hp:number,maxHP:number,armor:number,attack:number}
export type Action='damage'|'absorb'|'break'|'pierce'|'heal'|'boost'|'guard'|'buff'
export type Style='A'|'B'|'C'
type Options=Stats & {reaction:Action,amount:number,hitStyle:Style,reactionSpeed:number}

export function scenario({hp,maxHP,armor,attack,reaction,amount,hitStyle}:Options){
  // Synthetic shield examples always show the selected outcome.
  if(reaction==='absorb')armor=amount+2
  if(reaction==='break')armor=amount
  if(reaction==='pierce'){
    amount=Math.max(2,amount)
    armor=Math.floor(amount/2)
  }
  const before={hp,maxHP,armor,attack},after={...before}
  const damage=reaction!=='heal'&&reaction!=='boost'&&reaction!=='guard'&&reaction!=='buff'
  if(damage){
    after.armor=Math.max(0,armor-amount)
    after.hp=Math.max(1,hp-Math.max(0,amount-armor))
  }else if(reaction==='heal'){
    amount=Math.min(amount,Math.max(0,maxHP-hp))
    after.hp+=amount
  }else if(reaction==='boost'){
    after.hp+=amount
    after.maxHP+=amount
  }else if(reaction==='guard')after.armor+=amount
  else after.attack+=amount
  const material:'metal'|'flesh'=(armor>0&&damage)||reaction==='guard'?'metal':'flesh'
  const params=hitStyle==='C'&&damage?presets.heavy:presets.medium
  return {before,after,damage,amount,reaction,hitStyle,material,params}
}

export type Preview=ReturnType<typeof scenario>
export type ArmorSound='guard'|'absorb'|'break'|'pierce'
function soundAtContact(p:Preview):ArmorSound|'hit'|undefined{
  if(p.reaction==='guard')return 'guard'
  if(!p.damage)return
  if(!p.before.armor)return 'hit'
  if(p.after.armor)return 'absorb'
  return p.amount>p.before.armor?'pierce':'break'
}
export type Frame=Preview & {hideAmount?:boolean,reactionPower?:number,reactionShake?:number,sound?:ArmorSound|'hit',age:number,stats:Stats,running:boolean,contact:boolean}
export class Reaction {
  private readonly tailMs:number
  constructor(tailMs=0){this.tailMs=tailMs}
  plan?:Preview
  private startTime=0
  private finished?:Frame
  private speed=1
  private lastContact=-1
  start(s:Options,now:number){
    this.finished=undefined
    this.plan=scenario(s)
    this.startTime=now
    this.speed=s.reactionSpeed/100
    this.lastContact=-1
  }
  cancel(){this.plan=this.finished=undefined}
  sample(now:number,loop:boolean):Frame|undefined{
    const p=this.plan
    if(!p)return
    if(this.finished)return this.finished
    const elapsed=Math.round(Math.max(0,now-this.startTime)*1000*this.speed)
    const period=1600+this.tailMs,end=950+this.tailMs
    const cycle=loop?Math.floor(elapsed/period):0
    const age=(loop?elapsed%period:elapsed)-timing(p.params).contact
    const contact=age>=0&&cycle!==this.lastContact
    if(contact)this.lastContact=cycle
    const running=loop||age<end
    // Hold the final frame even when another effect keeps the scene ticking.
    if(!running)this.finished={...p,age:end,stats:p.after,running:false,contact:false}
    return {...p,age,sound:contact?soundAtContact(p):undefined,stats:age<0?p.before:p.after,running,contact}
  }
}

export function cloakLevel(from:number,to:number,elapsed:number){
  const t=Math.min(1,Math.max(0,elapsed*2))
  return from+(to-from)*t*t*(3-2*t)
}
