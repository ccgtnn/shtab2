import {noise,tau,type Pen} from '../summon/stage.ts'
import type {Circle} from './aim.ts'
export const cap=(v:number)=>Math.min(1,Math.max(0,v))
export function glow(c:Pen,x:number,y:number,r:number){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#faffff')
  g.addColorStop(.23,'#7ef7ffbf')
  g.addColorStop(.56,'#338bff69')
  g.addColorStop(1,'#342dff00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}
export function crystal(c:Pen,x:number,y:number,angle:number,size:number){
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(size,size)
  for(const sign of [-1,1]){
    c.beginPath();c.moveTo(-.82,0);c.lineTo(-.31,sign*.34);c.lineTo(1.2,0)
    c.fillStyle=sign<0?'#b8faff':'#278df4';c.fill()
    c.lineTo(-.14,sign*.12);c.closePath()
    c.fillStyle=sign<0?'#ffffff':'#69e9ff';c.fill()
  }
  c.restore()
}

export function burst(c:Pen,b:Circle,t:number){
  const {x,y,r}=b
  c.save()
  c.globalAlpha*=(1-t)**2
  glow(c,x,y,r*(1.3+t))
  c.strokeStyle='#affaff';c.lineWidth=1+r*.06*(1-t)
  c.beginPath();c.arc(x,y,r*(.45+1.48*Math.sqrt(t)),0,tau);c.stroke()
  for(let i=0;i<24;i++){
    const angle=i*tau/24+noise(i)*.17,d=r*(.43+(1-(1-t)**3)*(.69+noise(i+20)))
    crystal(c,x+Math.cos(angle)*d,y+Math.sin(angle)*d+r*t*t*.54,angle+t*noise(i)*2,r*(.08+.25*noise(i+51))*(1-t))
  }
  c.restore()
}
