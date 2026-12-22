import {smooth} from './summon.ts'
import {clamp} from './death.ts'

type Cue={start:number,action:'apply'|'remove'}
// A duel swaps hands, but the arena keeps the same unit IDs across turns.
export function freezeHistory(){
  let session:object|undefined
  const slots=new Map<number,{frozen:boolean,cue?:Cue}>()
  return (battle:object,id:number,frozen:boolean,now:number)=>{
    if(session!==battle){slots.clear();session=battle}
    const old=slots.get(id)
    if(old?.frozen===frozen)return old.cue
    const cue:Cue|undefined=old?{start:now,action:frozen?'apply':'remove'}:undefined
    slots.set(id,{frozen,cue})
    return cue
  }
}

export function iceDepth(angle:number,level:number){
  const drift=.47*Math.sin(angle*5)+.24*Math.cos(angle*13)+.22*Math.sin(angle*29)
  return 94*(1-level)*(1+level*drift)
}

export function iceChip(i:number,u:number){
  const random=(k:number)=>{const v=Math.sin(i*37+k*83)*7982;return v-Math.floor(v)}
  const seed=random(1)
  const a=i*2.4+.28*random(2),delay=.06+.23*random(3)
  const t=clamp((u-delay)/(.53+.17*random(4)))
  const radius=64+seed*22+t*(17+random(5)*53)
  return {x:Math.cos(a)*radius+(random(6)-.5)*90*t,y:Math.sin(a)*radius+259*t*t-23*t,
    angle:a+t*(i%2?1:-1)*(2+5*seed),size:4+random(7)*12,
    alpha:smooth(t/.11)*(1-smooth((t-.32)/.68))}
}
