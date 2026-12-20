import {presets,timing} from './presets.ts'
import {deathDefaults,clamp} from './death.ts'
import {smooth} from './summon.ts'

export function poisonEnabled(s:{poison:boolean,silence:string}){
  return s.poison&&s.silence==='off'
}

// Normalised time for the visual cue only. No target, damage or status changes.
export function poisonPose(t:number){
  const u=clamp(t)
  const open=smooth(u/.32),fade=smooth((u-.52)/.48)
  return {level:clamp(u/.92),open,fade,alpha:open*(1-fade),flash:Math.sin(Math.PI*clamp(u/.36))}
}

// Remap only the cosmetic progress. Both endpoints stay on the action clock.
export function poisonActionPhase(elapsed:number,ms:number,speed:number){
  const t=clamp(elapsed/(ms+400))
  return t*speed/(t*speed+(1-t)*100)
}

// Ages measured from contact, independent of the workshop's launch delay.
export function poisonTiming(speed:number){
  const duration=950*100/speed
  const onset=90,zero=onset+duration,death=zero+240
  return {onset,duration,zero,death,end:death+deathDefaults.duration}
}
export const battlePoison=poisonTiming(100)

// Only a successful attack supplies this cue. Keep the target alive until it ends.
export function poisonTimeline(elapsed:number,speed:number,loop:boolean){
  const timingFx=poisonTiming(speed)
  const start=220,contact=start+timing(presets.medium).contact
  const onset=contact+timingFx.onset,zero=contact+timingFx.zero,death=contact+timingFx.death
  const end=death+deathDefaults.duration+deathDefaults.reflow
  const time=loop?Math.max(0,elapsed)%(end+500):Math.max(0,elapsed)
  return {
    attack:Math.max(0,time-start),effect:clamp((time-onset)/timingFx.duration),
    lethal:time>=zero,deathAge:time-death,running:loop||time<end
  }
}
