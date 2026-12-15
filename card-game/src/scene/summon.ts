import type {Card} from '../domain/cards'
import type {ArenaSummon} from '../animation/arenaSummon'
import type {HandArea} from '../animation/handLayout'
import type {Art,Effects} from '../summon/art'
import {drawArrival,drawCarry,drawGap} from '../summon/scene'

// Reuse the laboratory's Canvas passes over Pixi without a second ticker.
export class SummonOverlay {
  readonly faces=new Map<Card,Art>()
  readonly fx:Effects
  private c=document.createElement('canvas').getContext('2d')!
  constructor(field:HTMLElement,fx:Effects){
    this.fx=fx
    this.c.canvas.style.pointerEvents='none'
    this.c.canvas.hidden=true
    field.append(this.c.canvas)
  }
  draw(play:ArenaSummon,{w,h}:HandArea,height:number,x:number,y:number){
    const c=this.c,canvas=c.canvas
    canvas.hidden=!play.active
    if(canvas.hidden)return
    const scale=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale)
      canvas.height=Math.round(h*scale)
    }
    c.setTransform(scale,0,0,scale,0,0)
    c.clearRect(0,0,w,h)
    c.save()
    c.translate(x,y)
    drawGap(c,play,this,play.clock)
    drawArrival(c,play.arrival,this,w,h,height,1,.55)
    c.restore()
    drawCarry(c,play,this)
  }
}
