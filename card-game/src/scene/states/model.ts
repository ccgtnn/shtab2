import {smooth} from '../../animation/summon.ts'

export const stateNames=['bleed','freeze','divine','barrier'] as const
export type State=typeof stateNames[number]
export const powerKey=(name:State)=>`${name}Power` as const
export type Style='A'|'B'|'C'
export type Drop={dropX:number,dropY:number,dropSize:number,dropGlow:number,dropPulse:boolean}
export type Appearance=Drop&{bleedStyle:Style,divineStyle:Style}&Record<State,boolean>&Record<`${State}Power`,number>
export type Demo={start:number,action:'play'|'apply'|'remove'}
export type Demos=Partial<Record<State,Demo>>

// Seconds on the shared visual clock. A demonstration always returns to the toggle.
const crackAt=.86,shatterTime=.72
export function stateActionPhase(elapsed:number,contact:number){
  const phase=elapsed<contact?elapsed/contact*crackAt:crackAt+(elapsed-contact)*shatterTime/400
  return demoPhase(false,{start:0,action:'play'},phase)
}

export function demoPhase(enabled:boolean,demo:Demo|undefined,time:number){
  const steady=enabled?1:0
  const age=demo?time-demo.start:Infinity
  const play=demo?.action==='play'
  const breakAt=play ? crackAt : 0
  const end=play ? 1.9 : demo?.action==='apply' ? .45 : shatterTime
  if(!demo||age<0||age>=end)return {level:steady,burst:0,running:false}
  if(demo.action==='apply')return {level:smooth(age/.45),burst:0,running:true}
  const burst=Math.max(0,Math.min(1,(age-breakAt)/shatterTime))
  const enter=play&&!enabled?smooth(age/.36):1
  const level=enter*(1-smooth(burst*2.8))+steady*smooth((age-1.52)/.38)
  return {level,burst,running:true}
}

// Fit the workshop impulse peak to contact, leaving the action tail for release.
export function bleedActionTime(elapsed:number,ms:number){
  return elapsed<ms?.5*elapsed/ms:.5+.7*(elapsed-ms)/400
}

// The drop stays visible during a trigger. Only a temporary preview fades back out.
export function bleedPhase(enabled:boolean,demo:Demo|undefined,time:number){
  if(demo?.action!=='play')return {...demoPhase(enabled,demo,time),burst:0}
  const age=time-demo.start
  const running=age>=0&&age<1.2
  const level=enabled?1:smooth(age/.22)*smooth((1.2-age)/.28)
  const burst=smooth((age-.32)/.18)*smooth((.82-age)/.32)
  return {level,burst,running}
}

export function dropPose(s:Drop,t:number,burst:number){
  const pulse=s.dropPulse?Math.sin(t*3.6)*.045:0
  const scale=.16*(s.dropSize/100)*(1+pulse+.3*burst)
  return {x:s.dropX,y:s.dropY,scale,glow:s.dropGlow/100*(.92+pulse)}
}
