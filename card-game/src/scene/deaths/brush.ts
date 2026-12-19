import type {Brush} from './stage.ts'

type Ink={color:number,alpha?:number,width?:number}
export const css=(color:number)=>'#'+color.toString(16).padStart(6,'0')

// Record a frame before compositing. A portrait can use a mask drawn later in update().
export class CanvasBrush implements Brush{
  private path=new Path2D()
  private draws:{path:Path2D,ink:Ink}[]=[]
  masked=false
  clear(){this.draws.length=0;this.path=new Path2D();return this}
  moveTo(x:number,y:number){this.path.moveTo(x,y);return this}
  lineTo(x:number,y:number){this.path.lineTo(x,y);return this}
  closePath(){this.path.closePath();return this}
  circle(x:number,y:number,r:number){this.path.arc(x,y,r,0,Math.PI*2);return this}
  rect(x:number,y:number,w:number,h:number){this.path.rect(x,y,w,h);return this}
  poly(points:number[]){
    this.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)this.lineTo(points[i],points[i+1])
    return this.closePath()
  }
  fill(style:Ink|number){
    this.draws.push({path:this.path,ink:typeof style==='number'?{color:style}:style})
    this.path=new Path2D()
    return this
  }
  stroke(style:Ink&{width:number}){return this.fill(style)}
  clip(c:CanvasRenderingContext2D){c.clip(this.draws[0]?.path??this.path)}
  paint(c:CanvasRenderingContext2D){
    if(this.masked)return
    c.save()
    const opacity=c.globalAlpha
    for(const {path,ink:{color,alpha=1,width}} of this.draws){
      c.globalAlpha=opacity*Math.min(1,Math.max(0,alpha))
      if(width){
        c.strokeStyle=css(color)
        c.lineWidth=width
        c.stroke(path)
      }else{
        c.fillStyle=css(color)
        c.fill(path)
      }
    }
    c.restore()
  }
}
