import type {Circle} from '../scene/aim.ts'
import {smooth,mix} from './summon.ts'
import type {MotionSettings} from '../domain/fxSettings.ts'

// Lift out of the deck, bank at the right rail and settle into the actual row slot.
export function deckPose(from:Circle,to:Circle,w:number,top:boolean,mode:MotionSettings['deckMode'],t:number){
  if(t>=1)return {...to,angle:0}
  const u=smooth(t/.42),v=smooth((t-.42)/.58),sign=top?1:-1
  const rail=Math.max(to.x,w-to.r*1.16)
  const bend=to.y+sign*to.r*.78
  const height=Math.sin(Math.PI*t)*(mode==='arc'?1.28:.42)
  const x=mix(mix(from.x,rail,u),to.x,v)
  const y=mix(mix(from.y,bend,u),to.y,v)+sign*height*to.r
  return {x,y,r:mix(from.r,to.r,smooth(t/.74))*(1+height*.22),angle:sign*Math.sin(Math.PI*t)*.28}
}
