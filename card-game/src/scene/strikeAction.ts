import {CanvasPen} from '../arena/arrowCanvas.ts'
import {motion} from '../animation/motion.ts'
import {prepare} from '../animation/route.ts'
import {timing} from '../animation/presets.ts'
import {drawContact,drawTrail} from './impactPaint.ts'
import type {Circle} from './aim.ts'
import type {ActionFx} from '../domain/actionFx.ts'
import type {Material} from '../animation/material.ts'
import type {appearance} from '../workshop/appearance.ts'

// An action may be a spell or a self-target. Move a portrait echo, never the board slot.
export function strikePainter(style:ReturnType<typeof appearance>){
  const cache=new WeakMap<object,Map<ActionFx,ReturnType<typeof capture>>>()
  function capture(c:CanvasRenderingContext2D,fx:ActionFx,source:Circle,a:Circle,b:Circle,target:Material){
    const {params,route,material}=style.strike(fx,target)
    const image=document.createElement('canvas')
    const m=c.getTransform(),r=source.r*m.a
    image.width=image.height=Math.min(384,Math.max(1,Math.ceil(2*r)))
    const pen=image.getContext('2d')!
    pen.beginPath()
    pen.arc(image.width/2,image.height/2,image.width*.49,0,Math.PI*2)
    pen.clip()
    pen.drawImage(c.canvas,source.x*m.a+m.e-r,source.y*m.d+m.f-r,2*r,2*r,0,0,image.width,image.height)
    return {params,material,image,path:prepare(a,b,route),times:timing(params)}
  }
  return (c:CanvasRenderingContext2D,fx:ActionFx,source:Circle,b:Circle,elapsed:number,key:object,target:Material)=>{
    const a=source.x===b.x&&source.y===b.y?{...b,y:b.y-b.r*2.7}:source
    let layers=cache.get(key)
    if(!layers)cache.set(key,layers=new Map())
    let data=layers.get(fx)
    if(!data)layers.set(fx,data=capture(c,fx,source,a,b,target))
    const {params,material,image,path,times}=data
    // Chain intervals own the flight duration. Keep the original recovery after contact.
    const time=times.contact+(elapsed-fx.ms)*(elapsed<fx.ms?times.contact/fx.ms:1)
    const hit={params,material,times,elapsed:time,counter:0,from:0,to:1}
    const m=motion(a,b,hit,path),u=m.attacker
    const g=new CanvasPen(c)
    c.save()
    c.translate(m.shake,-m.shake*.5)
    drawTrail(g,m,a,hit)
    if(m.age<115){
      c.save()
      c.translate(u.x,u.y)
      c.rotate(u.angle)
      c.globalAlpha=.78*Math.min(1,time/50,1-Math.max(0,m.age)/115)
      const r=a.r*u.scale
      c.drawImage(image,-r,-r,2*r,2*r)
      c.restore()
    }
    // Carry the burst with the recoil even when the underlying slot must stay fixed.
    m.point.x+=m.target.x-b.x
    m.point.y+=m.target.y-b.y
    drawContact(g,m,a,b,hit)
    c.restore()
  }
}
