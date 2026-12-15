import {extent,geometry,type Geometry,type Numbers} from './geometry.ts'
import {outline,portrait} from './portrait.ts'
import {material,energy} from './materials.ts'
import {legendFrame,legendLight,animates,type Legend} from './legend.ts'
import {stats} from './stats.ts'

type Context=CanvasRenderingContext2D
type Appearance=Legend & {speed:number} & Geometry & Numbers & Parameters<typeof portrait>[2] & Parameters<typeof material>[1] &
  {state:'normal'|'ready'|'chosen'|'target'|'tired'}

function status(c:Context,s:Appearance){
  if(s.state==='normal')return
  c.save()
  if(s.state==='tired'){
    c.fillStyle='#11182f88'
    c.fill(outline(s,geometry(s).width/2))
    c.fillStyle='#e4efff'
    c.font='bold 35px Georgia'
    c.fillText('Z',-10,-70)
    c.font='bold 22px Georgia'
    c.fillText('z',15,-94)
  }else{
    c.strokeStyle={chosen:'#ffcf45',ready:'#7cff88',target:'#ff565e'}[s.state]
    c.shadowColor=c.strokeStyle
    c.shadowBlur=15
    c.lineWidth=6
    if(s.state==='target')c.setLineDash([14,9])
    c.stroke(outline(s,s.legend?-24:-geometry(s).width/2-6))
    if(s.state==='chosen'){
      c.fillStyle=c.strokeStyle
      if(s.legend)c.rotate(-.56)
      c.fill(new Path2D('M-15 -174 L0 -160 15 -174Z'))
    }
  }
  c.restore()
}

function layer(radius:number,density:number,draw:(c:Context)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.ceil(2*radius*density)
  const c=canvas.getContext('2d')!
  c.scale(canvas.width/(2*radius),canvas.width/(2*radius))
  c.translate(radius,radius)
  draw(c)
  return (target:Context)=>target.drawImage(canvas,-radius,-radius,2*radius,2*radius)
}

// Separate foreground keeps numbers above animated rims and future overlays.
export function surface(image:HTMLImageElement,s:Appearance,density:number,jewel:HTMLImageElement){
  const radius=Math.max(188,extent(s)+14)
  const face=layer(radius,density,c=>{
    portrait(c,image,s)
    material(c,s)
    if(s.legend)legendFrame(c,s,jewel)
  })
  const front=layer(radius,density,c=>{
    status(c,s)
    stats(c,s)
  })
  return (c:Context,phase:number)=>{
    face(c)
    if(s.frame==='D'&&s.motion)energy(c,s,phase*s.speed/100)
    if(animates(s))legendLight(c,s,phase)
    front(c)
  }
}
