import {clamp} from './death.ts'
import {ghost} from './afterlife.ts'

export function rattleEnabled(s:{rattle:boolean,silence:string}){
  return s.rattle&&s.silence==='off'
}

const destination=ghost(1).y
export function rattlePose(t:number){
  const u=clamp(t),rise=ghost(u)
  const lift=(rise.y/destination+u*(2-u))/2
  const flare=Math.sin(Math.PI*clamp(u/.38))
  return {lift,flare,opacity:Math.min(1,u*9,(1-u)*4),scale:rise.scale+1.65*Math.sin(Math.PI*u)}
}
