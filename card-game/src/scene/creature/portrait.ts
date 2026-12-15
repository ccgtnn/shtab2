import {geometry,type Geometry} from './geometry.ts'
import {paintFace} from '../tokenCanvas.ts'

export function outline(s:Geometry,inset=0){
  const {rx,ry,card}=geometry(s)
  const path=new Path2D()
  if(card)path.roundRect(inset-rx,inset-ry,2*(rx-inset),2*(ry-inset),Math.max(8,42-inset))
  else path.ellipse(0,0,rx-inset,ry-inset,0,0,Math.PI*2)
  return path
}

export function portrait(c:CanvasRenderingContext2D,image:HTMLImageElement,
  s:Geometry & {zoom:number,panX:number,panY:number}){
  c.save()
  if(s.shape==='circle'&&s.zoom===100&&!s.panX&&!s.panY){
    c.translate(-160,-152)
    paintFace(c,image)
  }else{
    const {rx,ry}=geometry(s)
    c.clip(outline(s))
    const scale=Math.max(2*rx/image.width,2*ry/image.height)*s.zoom/100
    const w=image.width*scale,h=image.height*scale
    const x=(2*rx-w)*(.5-s.panX/200)
    const y=(2*ry-h)*(.25-s.panY*(s.panY>0 ? .25 : .75)/100)
    c.drawImage(image,x-rx,y-ry,w,h)
  }
  c.restore()
}
