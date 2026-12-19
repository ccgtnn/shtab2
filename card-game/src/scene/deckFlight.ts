import type {Circle} from './aim.ts'
import {deckPose} from '../animation/deckFlight.ts'
import type {MotionSettings} from '../domain/fxSettings.ts'
import {drawExit} from './cardExit.ts'

export function flightFrame(c:CanvasRenderingContext2D,from:Circle,to:Circle|undefined,w:number,top:boolean,
  mode:MotionSettings['deckMode'],t:number,paint:()=>void,card:()=>HTMLCanvasElement){
  if(t<0)return
  const dest=to??{x:w-from.r*2.4,y:from.y+(top?1:-1)*from.r*2.2,r:from.r*1.6}
  const p=deckPose(from,dest,w,top,mode,to?t:Math.min(1,t*2))
  if(!to){
    drawExit(c,'embers',{...p,width:p.r*1.6,height:p.r*2.42},p,Math.max(0,(t-.46)/.54),card())
    return
  }
  c.save()
  c.translate(p.x,p.y)
  c.rotate(p.angle)
  c.scale(p.r/173,p.r/173)
  c.globalAlpha=Math.min(1,t*9)
  paint()
  c.restore()
}
