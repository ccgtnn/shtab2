import {presets,timing} from './presets.ts'

export type Stats={hp:number,armor:number,attack:number}
export type Action='damage'|'absorb'|'break'|'pierce'|'heal'|'guard'|'buff'
export type Style='A'|'B'|'C'
type Options=Stats & {reaction:Action,amount:number,hitStyle:Style,reactionSpeed:number}

export function scenario({hp,armor,attack,reaction,amount,hitStyle}:Options){
  // Synthetic shield examples always show the selected outcome.
  if(reaction==='absorb')armor=amount+2
  if(reaction==='break')armor=amount
  if(reaction==='pierce'){
    amount=Math.max(2,amount)
    armor=Math.floor(amount/2)
  }
  const before={hp,armor,attack},after={...before}
  const damage=reaction!=='heal'&&reaction!=='guard'&&reaction!=='buff'
  if(damage){
    after.armor=Math.max(0,armor-amount)
    after.hp=Math.max(1,hp-Math.max(0,amount-armor))
  }else if(reaction==='heal')after.hp+=amount
  else if(reaction==='guard')after.armor+=amount
  else after.attack+=amount
  const material:'metal'|'flesh'=(armor>0&&damage)||reaction==='guard'?'metal':'flesh'
  const params=hitStyle==='C'&&damage?presets.heavy:presets.medium
  return {before,after,damage,amount,reaction,hitStyle,material,params}
}

export type Preview=ReturnType<typeof scenario>
export type Frame=Preview & {age:number,stats:Stats,running:boolean,contact:boolean}
export class Reaction {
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
    const cycle=loop?Math.floor(elapsed/1600):0
    const age=(loop?elapsed%1600:elapsed)-timing(p.params).contact
    const contact=age>=0&&cycle!==this.lastContact
    if(contact)this.lastContact=cycle
    const running=loop||age<950
    // Hold the final frame even when another effect keeps the scene ticking.
    if(!running)this.finished={...p,age:950,stats:p.after,running:false,contact:false}
    return {...p,age,stats:age<0?p.before:p.after,running,contact}
  }
}

export function cloakLevel(from:number,to:number,elapsed:number){
  const t=Math.min(1,Math.max(0,elapsed*2))
  return from+(to-from)*t*t*(3-2*t)
}
