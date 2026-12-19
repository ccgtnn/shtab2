import {impact,smooth} from './summon.ts'

// Normalised height above the table. The two rebounds share the landing clock.
export function chipPose(t:number){
  const fall=Math.min(1,Math.max(0,(t-.19)/(impact.G-.19)))
  const after=Math.max(0,(t-impact.G)/(1-impact.G))
  const first=after<.71
  const u=first?after/.71:Math.min(1,(after-.71)/.29)
  const bounce=4*u*(1-u)*(first?.075:.012)
  const height=1-fall*fall+bounce
  const tilt=.34*(1-smooth(fall))-.42*bounce
  const scale=1+.26*height
  return {height,scale,tilt,spin:-.11*(1-smooth(fall)),after}
}
