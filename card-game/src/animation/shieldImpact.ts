import type {Hit} from './arena.ts'
import type {Point} from '../scene/aim.ts'
import {smooth} from './summon.ts'
import {clamp} from './death.ts'

export type Contact={angle:number,age:number}
type Normal={nx:number,ny:number,age:number}

export function shieldContact(id:number,p:Point,hit?:Hit,m?:Normal,spell?:{hit:Hit,age:number},kind:'divine'|'barrier'='divine'):Contact|undefined{
  if(hit&&m&&m.age>=0){
    const side=id===hit.to&&hit.direct?.block===kind?-1:id===hit.from&&hit.reply?.block===kind?1:0
    if(side)return {angle:Math.atan2(side*m.ny,side*m.nx),age:m.age}
  }
  const source=spell?.hit.pulse?.origin
  if(source&&spell?.hit.direct?.block===kind&&spell.age>=0)
    return {angle:Math.atan2(source.y-p.y,source.x-p.x),age:spell.age}
}

// Angles relative to the impact normal, time in fractions of the removal cue.
export const shellWave=(u:number)=>Math.PI*clamp(u/.38)
export function shellRadius(a:number,u:number){
  const dent=smooth(u/.09)*(1-smooth((u-.09)/.21))
  const ripple=Math.exp(-((Math.abs(a)-shellWave(u))**2/.045))*smooth(u/.07)*(1-smooth((u-.21)/.11))
  return 113-32*dent*Math.exp(-a*a/.16)+7*ripple
}

export function fragment(i:number,u:number){
  const a=i*Math.PI/12
  const seed=.5+.5*Math.sin(i*41.6+4)
  const delay=.19+.18*Math.acos(Math.cos(a))/Math.PI+seed*.055
  const t=clamp((u-delay)/(.44+.13*seed))
  const travel=(135+seed*99)*t*(1-.36*t)
  return {a,travel,spin:t*(3+5*seed)*(i%2?1:-1),fall:t*t*136,
    opacity:smooth((u-delay+.07)/.07)*(1-smooth((t-.19)/.81))}
}
