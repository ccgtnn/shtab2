import { Graphics } from 'pixi.js'
import { Contour, streamPoint } from '../animation/contour.ts'
import { cycle, palettes } from '../animation/energy.ts'
import type { Circle, Point, Settings } from './aim.ts'

export class ContourLayer {
  readonly graphics=new Graphics()
  readonly fade=new Contour()
  private arcs:Point[][]=[]
  private exit?:Point

  reset(){
    this.fade.reset()
    this.graphics.clear()
    this.exit=undefined
    this.arcs=[]
  }
  advance(dt:number){
    if(!this.fade.visible)return
    this.fade.advance(dt)
    if(!this.fade.visible)this.reset()
    else this.graphics.alpha=this.fade.alpha
  }
  draw(rim:Circle|undefined,exit:Point|undefined,s:Settings,phase:number){
    if(!s.contour){
      if(this.fade.visible)this.reset()
      return
    }
    this.fade.setActive(!!exit)
    // Let the last painted frame fade with the shaft after release.
    if(!rim||!exit)return
    const g=this.graphics.clear()
    g.alpha=1
    if(this.exit!==exit){
      this.exit=exit
      this.arcs=[-1,1].map(side=>Array.from({length:21},(_,i)=>streamPoint(rim,exit,side,i/20)))
    }
    const c=palettes[s.palette], power=s.contour/100
    const beat=s.style==='segments'?phase:cycle(phase)
    const t=beat%1
    const pulse=.5+.5*Math.cos(2*Math.PI*t)
    const w=Math.min(4,rim.r*.125)
    const glow=power*s.glow
    function stroke(points:Point[],width:number,color:number,alpha:number){
      if(alpha>0)g.poly(points,false).stroke({width,color,alpha:Math.min(1,alpha),cap:'round',join:'round'})
    }
    for(const [i,side] of [-1,1].entries()){
      const arc=this.arcs[i]
      stroke(arc,w*3.8,c.halo,.12*glow)
      stroke(arc,w*2.1,c.inner,.24*glow)
      stroke(arc,w,c.tip,power*.64)
      const peak=Math.sin(Math.PI*t)
      const trail=Array.from({length:8},(_,k)=>streamPoint(rim,exit,side,t*(.64+.36*k/7)))
      stroke(trail,w*2.4,c.inner,.36*peak*glow)
      stroke(trail,w*1.3,c.thread,.9*peak*power)
      stroke(trail.slice(-4),w*.67,c.core,peak*power)
      for(let j=0;j<2;j++){
        const age=(t+j*.5+i*.16)%1
        const a=Math.sin(Math.PI*age)**2
        const p=streamPoint(rim,exit,side,.18+j*.39+age*.3)
        const drift=age*12/rim.r
        g.circle(p.x+(p.x-rim.x)*drift,p.y+(p.y-rim.y)*drift,1.35)
          .fill({color:c.spark,alpha:Math.min(1,a*power)})
      }
    }
    const radius=(w+1)*(.85+.32*pulse)
    g.circle(exit.x,exit.y,radius*2.6).fill({color:c.halo,alpha:.1*glow})
    g.circle(exit.x,exit.y,radius*1.65).fill({color:c.inner,alpha:.26*glow})
    g.circle(exit.x,exit.y,radius).fill({color:c.core,alpha:Math.min(1,power*(.8+.2*pulse))})
  }
}
