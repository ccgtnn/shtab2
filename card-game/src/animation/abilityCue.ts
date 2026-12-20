import {clamp} from './death.ts'
import {smooth} from './summon.ts'

export type Cue={start:number,loop:boolean}
// A local preview clock. A future battle event supplies its own start time.
export function cueProgress(cue:Cue,now:number,speed=100){
  const seconds=Math.max(0,now-cue.start)*speed/100
  return clamp((cue.loop?seconds%1.8:seconds)/1.05)
}

export function placementPose(t:number){
  const u=clamp(t)
  const open=smooth(u/.32)
  const fade=smooth((u-.46)/.54)
  return {alpha:open*(1-fade),reach:1-(1-u)**4,open,fade}
}

// The preview reserves the maximum footprint once, independent of slider position.
export {placementSizes} from '../domain/traitFx.ts'

// An action must complete inside its own window, including at 25% speed.
export function placementActionTime(t:number,speed:number){
  const u=clamp(t),scaled=u*speed/100
  return scaled/(1-u+scaled)
}
