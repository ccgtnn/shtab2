import {smooth,mix} from '../animation/summon.ts'
import {chipPose} from '../animation/chip.ts'
import {face} from './effects.ts'
import type {Stage,Pen} from './stage.ts'

const tau=2*Math.PI
export function chip(c:Pen,t:number,r:number,image:HTMLImageElement,color:string){
  const {height,scale,tilt,spin,after}=chipPose(t)
  c.save()
  c.scale(r,r)
  c.save()
  c.translate(.25*height,.13+.23*height)
  c.scale(1+.48*height,.84+.26*height)
  const shadow=c.createRadialGradient(0,0,.4,0,0,1.32)
  shadow.addColorStop(0,'#000e')
  shadow.addColorStop(1,'#0000')
  c.globalAlpha*=.94-.56*height
  c.fillStyle=shadow
  c.fillRect(-1.4,-1.4,2.8,2.8)
  c.restore()
  if(after>0){
    c.save()
    c.globalAlpha*=(1-after)**2
    c.strokeStyle=color
    c.lineWidth=.044
    c.beginPath();c.ellipse(0,.08,1+after,1+after*.72,0,0,tau);c.stroke()
    c.fillStyle='#ffe2ac'
    for(let i=0;i<17;i++){
      c.rotate(tau/17)
      c.fillRect(1+after*(.6+(i%4)*.28),0,.08,.024)
    }
    c.restore()
  }
  c.translate(-.18*height,-1.11*height)
  c.rotate(spin)
  c.scale(scale,scale)
  const depth=.065+.23*Math.abs(Math.sin(tilt)),flat=Math.cos(tilt)
  const edge=c.createLinearGradient(-1,0,1,0)
  ;['#372520','#e6c489','#76502b','#38241c','#ad8149','#fff0bc','#503827'].forEach((v,i)=>edge.addColorStop(i/6,v))
  c.fillStyle=edge
  c.beginPath()
  c.ellipse(0,depth,1,flat,0,0,Math.PI)
  c.ellipse(0,0,1,flat,0,Math.PI,tau)
  c.closePath();c.fill()
  c.scale(1,flat)
  c.beginPath();c.arc(0,0,1,0,tau);c.fill()
  c.save()
  c.scale(1/100,1/100)
  face(c,image,90,color)
  c.restore()
  const shine=c.createLinearGradient(-.4,-1,.6,.9)
  shine.addColorStop(0,'#ffffffe0')
  shine.addColorStop(.32,'#ffffff08')
  shine.addColorStop(1,'#130e2744')
  c.fillStyle=shine
  c.beginPath();c.arc(0,0,.99,0,tau);c.fill()
  c.restore()
}

export function chipArrival({c,a,t,art}:Stage){
  const {x,y,r}=a.unit.pose
  const fly=smooth(t/.24),blend=smooth((t-.11)/.14)
  if(blend<1){
    const w=mix(a.from.width,2.42*r,fly)
    c.save()
    c.translate(mix(a.from.x-x,-.18*r,fly),mix(a.from.y-y,-1.11*r,fly))
    c.rotate(mix(a.from.angle,-.27,fly))
    c.globalAlpha*=1-blend
    c.drawImage(art.full,-w/2,-w*.76,w,w*1.52)
    c.restore()
  }
  c.save()
  c.globalAlpha*=blend
  chip(c,t,r,art.image,art.color)
  c.restore()
}
