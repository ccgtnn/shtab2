import {impact,smooth} from './summon.ts'

// Normalised height above the table. The two rebounds share the landing clock.
export function chipPose(t:number){
  const fall=Math.min(1,Math.max(0,(t-.19)/(impact.G-.19)))
  const after=Math.max(0,(t-impact.G)/(1-impact.G))
  const first=after<.71
  const u=first?after/.71:Math.min(1,(after-.71)/.29)
  const bounce=4*u*(1-u)*(first?.145:.024)
  const height=1-fall*fall+bounce
  const tilt=.88*(1-smooth(fall))-.95*bounce
  const scale=.94+.37*height
  return {height,scale,tilt,spin:-.27*(1-smooth(fall)),after}
}
