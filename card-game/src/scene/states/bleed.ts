import {noise,pulse} from '../../summon/stage.ts'
import {draw,type Effect} from './shared.ts'

export const bleed:Effect={
  stamp(c){
    const shade=c.createLinearGradient(0,30,0,94)
    shade.addColorStop(0,'#60001900')
    shade.addColorStop(1,'#870014ca')
    c.fillStyle=shade
    c.beginPath()
    c.arc(0,0,94,0,Math.PI)
    c.fill()
  },
  paint(c,layer,t,level,burst){
    const hit=pulse(burst,.28,.15)*(burst>0&&burst<1?1:0)
    draw(c,layer,Math.min(1,level*(.66+.13*Math.cos(3*t))+hit))
    c.globalAlpha*=Math.min(1,level+hit)
    c.lineCap='round'
    for(let i=0;i<7;i++){
      const x=(i-3)*18+noise(i)*6
      const u=(t*.29+noise(i+5))%1
      const start=42+noise(i+9)*16
      const y=start+(Math.sqrt(91*91-x*x)-start)*u*u
      const r=(2.8+noise(i+7)*3.8)*Math.sin(Math.PI*u)**.4*(1+.32*hit)
      c.strokeStyle='#650016ad'
      c.lineWidth=Math.max(.2,r*.7)
      c.beginPath()
      c.moveTo(x,start)
      c.lineTo(x,y)
      c.stroke()
      c.fillStyle='#80051d'
      c.beginPath()
      c.moveTo(x,y-2.6*r)
      c.bezierCurveTo(x-r*.35,y-r,x-2*r,y+r,x,y+r)
      c.bezierCurveTo(x+2*r,y+r,x+r*.35,y-r,x,y-2.6*r)
      c.fill()
      c.fillStyle='#ff9795'
      c.beginPath()
      c.ellipse(x-r*.4,y-r*.25,r*.17,r*.38,.3,0,Math.PI*2)
      c.fill()
    }
    if(hit>.01){
      c.strokeStyle='#fc274d'
      c.lineWidth=5*hit
      c.beginPath()
      c.arc(0,0,76+burst*28,.5,Math.PI-.5)
      c.stroke()
    }
  },
}
