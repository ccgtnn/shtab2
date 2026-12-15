import {smooth} from '../../animation/summon.ts'

export const stateNames=['bleed','freeze','divine','barrier'] as const
export type State=typeof stateNames[number]
export const powerKey=(name:State)=>`${name}Power` as const
export type Appearance=Record<State,boolean>&Record<`${State}Power`,number>
export type Demo={start:number,action:'play'|'apply'|'remove'}
export type Demos=Partial<Record<State,Demo>>

// Seconds on the shared visual clock. A demonstration always returns to the toggle.
export function demoPhase(enabled:boolean,demo:Demo|undefined,time:number){
  const steady=enabled?1:0
  const age=demo?time-demo.start:Infinity
  const play=demo?.action==='play'
  const breakAt=play ? .86 : 0
  const end=play ? 1.9 : demo?.action==='apply' ? .45 : .72
  if(!demo||age<0||age>=end)return {level:steady,burst:0,running:false}
  if(demo.action==='apply')return {level:smooth(age/.45),burst:0,running:true}
  const burst=Math.max(0,Math.min(1,(age-breakAt)/.72))
  const enter=play&&!enabled?smooth(age/.36):1
  const level=enter*(1-smooth(burst*2.8))+steady*smooth((age-1.52)/.38)
  return {level,burst,running:true}
}
