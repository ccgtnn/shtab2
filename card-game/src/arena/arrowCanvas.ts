import type {ArrowPen} from '../scene/arrowPaint.ts'
import type {Point} from '../scene/aim.ts'

export const cssColor=(value:number)=>'#'+value.toString(16).padStart(6,'0')

export class CanvasPen implements ArrowPen {
  private ctx:CanvasRenderingContext2D
  constructor(ctx:CanvasRenderingContext2D){this.ctx=ctx}
  moveTo(x:number,y:number){
    this.ctx.beginPath()
    this.ctx.moveTo(x,y)
    return this
  }
  lineTo(x:number,y:number){
    this.ctx.lineTo(x,y)
    return this
  }
  poly(points:Point[],close=true){
    this.moveTo(points[0].x,points[0].y)
    for(let i=1;i<points.length;i++)this.lineTo(points[i].x,points[i].y)
    if(close)this.ctx.closePath()
    return this
  }
  circle(x:number,y:number,r:number){
    this.ctx.beginPath()
    this.ctx.arc(x,y,r,0,2*Math.PI)
    return this
  }
  fill(style:Parameters<ArrowPen['fill']>[0]){
    const {color,alpha=1}=typeof style==='number'?{color:style}:style
    this.ctx.globalAlpha=Math.min(1,alpha)
    this.ctx.fillStyle=cssColor(color)
    this.ctx.fill()
    return this
  }
  stroke({color,alpha=1,width,cap,join}:Parameters<ArrowPen['stroke']>[0]){
    const c=this.ctx
    c.lineWidth=width
    c.lineCap=cap??'butt'
    c.lineJoin=join??'miter'
    c.globalAlpha=Math.min(1,alpha)
    c.strokeStyle=cssColor(color)
    c.stroke()
    return this
  }
}
