import {paint} from '../scene/arrowPaint.ts'
import {streamPoint} from '../animation/contour.ts'
import {palettes} from '../animation/energy.ts'
import {CanvasPen} from './arrowCanvas.ts'
import {AimPath,settings,type Intent} from './aiming.ts'
import type {Circle,Point} from '../scene/aim.ts'
import type {Board} from './layout.ts'
import type {Options} from './options.ts'

export function drawGuide(c:CanvasRenderingContext2D,b:Board,path:AimPath,intent:Intent,
  from:Circle,p:Point|undefined,to:Circle|undefined,id:number|undefined,time:number,dt:number){
  const s=settings(b.settings,b.phone,intent),phase=time*s.speed
  const line=p&&path.sample(from,p,to,id,s,b.w,b.h,dt)
  const pen=new CanvasPen(c),colors=palettes[s.palette]
  c.save()
  if(intent==='attack'){
    pen.circle(from.x,from.y,from.r).stroke({color:colors.inner,width:2})
    if(line&&s.style!=='classic'){
      for(const side of [-1,1]){
        const u=(phase*1.4)%1
        const points=Array.from({length:14},(_,i)=>streamPoint(from,line.start,side,u*i/13))
        pen.poly(points,false).stroke({color:colors.core,width:2,alpha:Math.sin(u*Math.PI)})
      }
    }
  }
  if(to){
    const color=intent==='attack'?0xffc548:colors.inner
    const wave=.5+.5*Math.sin(time*7)
    const r=to.r+1+wave*2
    pen.circle(to.x,to.y,r).stroke({width:9,color,alpha:.22*s.glow})
    pen.circle(to.x,to.y,r).stroke({width:2+wave,color})
    pen.circle(to.x,to.y,r+2).stroke({width:1,color:0xfff6df,alpha:.7})
    // Compass points tighten towards the rim without covering the portrait.
    c.save()
    c.translate(to.x,to.y)
    const span=Math.min(6,to.r*.18)
    for(let i=0;i<4;i++){
      const tip=r+1
      pen.poly([{x:tip,y:0},{x:tip+span,y:-span*.75},{x:tip+2*span,y:0},{x:tip+span,y:span*.75}])
        .stroke({color:0x180e20,width:2.5,join:'round'})
      pen.fill(color)
      pen.circle(tip+span,0,span*.38).fill(0xfff9db)
      c.rotate(Math.PI/2)
    }
    c.restore()
  }
  if(line)paint(pen,pen,line,s,!!to,phase)
  c.restore()
}

// Show all target types even when the demo hand contains only damage spells.
export function preview(canvas:HTMLCanvasElement,o:Options,phone:boolean){
  const c=canvas.getContext('2d')!
  c.setTransform(2,0,0,2,0,0)
  c.clearRect(0,0,340,120)
  const titles={attack:'Атака',harmful:'Урон',beneficial:'Помощь'}
  const pen=new CanvasPen(c)
  for(const [i,key] of (['attack','harmful','beneficial'] as const).entries()){
    const y=21+i*39,s=settings(o,phone,key)
    c.save()
    c.fillStyle='#d4dfee';c.font='13px system-ui';c.fillText(titles[key],12,y+4)
    const line=new AimPath().sample({x:85,y:y+5,r:4},{x:298,y:y-10},{x:316,y:y+4,r:8},1,s,340,120,0)
    if(line)paint(pen,pen,line,s,true,.35)
    c.restore()
  }
}
