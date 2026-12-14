import { Graphics } from 'pixi.js'
import { Contour, streamPoint } from '../animation/contour.ts'
import { cycle, palettes } from '../animation/energy.ts'
import { rim, type Circle, type Point, type Settings } from './aim.ts'

const tau=2*Math.PI
const clamp=(a:number)=>Math.max(0,Math.min(1,a))
const top=-Math.PI/2

function polar(c:Circle,angle:number,r:number){
  return {x:c.x+r*Math.cos(angle),y:c.y+r*Math.sin(angle)}
}

export class ContourLayer {
  readonly graphics=new Graphics()
  private fade=new Contour()
  private last?:{slot:Circle,settings:Settings}
  private angle=top
  private origin=top
  private steering=0
  owner=-1
  mode:'idle'|'selected'|'drawing'|'locked'|'fading'='idle'

  get animating(){
    const s=this.last?.settings
    return this.mode==='fading'||!!(s && s.contour && s.style!=='classic')
  }
  reset(){
    this.fade.reset()
    this.graphics.clear()
    this.last=undefined
    this.mode='idle'
    this.owner=-1
    this.steering=0
    this.angle=this.origin=top
  }
  advance(dt:number){
    if(!this.animating)return
    if(this.mode==='fading'){
      this.fade.advance(dt)
      if(!this.fade.visible)this.reset()
      else this.graphics.alpha=this.fade.alpha
    }else if(this.steering>0)this.steering=Math.max(0,this.steering-dt/120)
  }
  draw(id:number,slot:Circle|undefined,exit:Point|undefined,locked:boolean,s:Settings,phase:number){
    if(!slot){
      if(this.mode!=='idle'&&this.mode!=='fading'){
        this.mode='fading'
        this.fade.setActive(false)
      }
      return
    }
    if(this.owner!==id||this.mode==='fading'){
      this.reset()
      this.owner=id
      this.fade.setActive(true)
      this.graphics.alpha=1
    }
    const before=this.mode
    this.mode=locked?'locked':exit?'drawing':'selected'
    const old=this.last?.settings
    if(!this.animating && before===this.mode && this.last?.slot===slot &&
      old?.style===s.style && old.palette===s.palette && old.contour===s.contour && old.glow===s.glow)return
    if(!old||old.style!==s.style||old.palette!==s.palette||old.contour!==s.contour||
      old.glow!==s.glow||this.last?.slot!==slot)this.last={slot,settings:{...s}}

    const g=this.graphics.clear(), c=rim(slot)
    const colors=palettes[s.palette], power=s.contour/100
    const r=c.r+2, w=Math.min(4,c.r*.13)
    const glow=power*s.glow*(locked?1.25:1)
    const arc=(from:number,to:number)=>{
      const p=polar(c,from,r)
      return g.moveTo(p.x,p.y).arc(c.x,c.y,r,from,to)
    }
    const ring=(width:number,color:number,alpha:number)=>{
      if(alpha>0)g.circle(c.x,c.y,r).stroke({width,color,alpha:clamp(alpha)})
    }
    if(!power){
      ring(1.6,colors.tip,1)
      return
    }
    if(s.style==='classic'){
      ring(w*2.6,colors.halo,.16*glow)
      ring(w*1.65,colors.inner,.24*glow)
      ring(1.6+w*.4*power,colors.tip,1)
      return
    }

    // Only steer the flowing light. The junction always uses the live path origin.
    if(exit){
      if(before==='selected'){
        this.steering=1
        this.origin=this.angle
      }
      const a=Math.atan2(exit.y-c.y,exit.x-c.x)
      const delta=Math.atan2(Math.sin(this.origin-a),Math.cos(this.origin-a))
      const t=this.steering
      this.angle=a+delta*t*t*(3-2*t)
    }else this.steering=0

    const beat=s.style==='segments'?phase:cycle(phase)
    const pulse=.5+.5*Math.cos(tau*beat)
    const energy=s.style==='energy'
    if(s.style==='segments'){
      for(const side of [-1,1])for(let i=0;i<9;i++){
        const wave=(.5+.5*Math.cos(tau*(i/4.5-phase)))**3
        const a=this.angle+side*Math.PI*(1-(i+.5)/9)
        const span=.126
        arc(a-span,a+span)
          .stroke({width:w*2.5,color:colors.halo,alpha:clamp(glow*(.13+.2*wave))})
        arc(a-span,a+span)
          .stroke({width:w,color:colors.inner,alpha:clamp(.35+power*(.38+.27*wave))})
        if(wave>.05)arc(a-span,a+span)
          .stroke({width:w*.62,color:colors.core,alpha:clamp(wave*power)})
      }
    }else if(energy){
      ring(w*5.6,colors.halo,.09*glow)
      ring(w*3.8,colors.halo,.18*glow)
      ring(w*2.4,colors.inner,.32*glow)
      ring(w*1.4,colors.inner,.9*power)
      ring(w*.55,colors.core,(.78+.17*pulse)*power)
      const join=exit&&!this.steering?exit:polar(c,this.angle,c.r)
      drawEnergy(g,c,join,s,beat,w,glow)
    }else{
      ring(w*3.2,colors.halo,glow*(.11+.05*pulse))
      ring(w*1.8,colors.inner,.22*glow)
      ring(w*.85,colors.tip,.5+power*(.32+.12*pulse))
      const a=this.angle+phase*tau*.68
      for(let i=0;i<10;i++){
        const t=(i+1)/10, end=a-(1-t)*1.4
        arc(end-.14,end).stroke({width:w*(.48+.35*t),
          color:colors.core,alpha:clamp(t*t*power),cap:'round'})
      }
    }
    if(exit){
      const size=w*(energy?1.55:1)*(.95+.22*pulse)
      g.circle(exit.x,exit.y,size*2.5).fill({color:colors.halo,alpha:clamp(.15*glow)})
      g.circle(exit.x,exit.y,size*1.55).fill({color:colors.inner,alpha:clamp(.43*glow)})
      g.circle(exit.x,exit.y,size).fill({color:colors.core,alpha:clamp(power)})
    }
  }
}

function drawEnergy(g:Graphics,c:Circle,join:Point,s:Settings,beat:number,w:number,glow:number){
  const colors=palettes[s.palette],power=s.contour/100
  function stroke(points:Point[],width:number,color:number,alpha:number){
    if(alpha>0)g.poly(points,false).stroke({width,color,alpha:clamp(alpha),cap:'round',join:'round'})
  }
  for(const side of [-1,1]){
    const t=side<0?beat%1:(beat*.76+.34)%1
    const peak=Math.sin(Math.PI*t)
    const trail=Array.from({length:9},(_,k)=>streamPoint(c,join,side,t*(.56+.44*k/8)))
    stroke(trail,w*3.2,colors.halo,.44*peak*glow)
    stroke(trail,w*1.8,colors.thread,.93*peak*power)
    stroke(trail.slice(-5),w*.9,colors.core,peak*power)
    const thread=Array.from({length:41},(_,i)=>{
      const angle=tau*i/40
      const wave=side*Math.sin(4*angle-beat*4)
      return polar(c,angle,c.r+w*(1.55+wave))
    })
    stroke(thread,w*.75,colors.inner,.26*glow)
    stroke(thread,1.1,colors.thread,.87*power)
    if(s.particles)for(let j=0;j<3;j++){
      const age=(t+j/3)%1
      const p=streamPoint(c,join,side,.1+j*.24+age*.32)
      const drift=age*14/c.r
      g.circle(p.x+(p.x-c.x)*drift,p.y+(p.y-c.y)*drift,1.5)
        .fill({color:colors.spark,alpha:clamp(Math.sin(Math.PI*age)**2*power)})
    }
  }
  // A deterministic short discharge every four beats, with a soft envelope.
  const age=(beat%4)/.28
  if(age<1){
    const angle=Math.floor(beat/4)*2.4
    const bolt=Array.from({length:8},(_,i)=>polar(c,angle+i*.105,c.r+w*(i%2?2.4:.75)))
    const alpha=Math.sin(Math.PI*age)**2
    stroke(bolt,3.5,colors.inner,.6*alpha*glow)
    stroke(bolt,1.25,colors.core,alpha*power)
  }
}
