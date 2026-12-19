import {smooth,mix} from '../animation/summon.ts'
import {chipPose} from '../animation/chip.ts'
import {face} from './effects.ts'
import type {Stage,Pen} from './stage.ts'

const tau=2*Math.PI
export function chip(c:Pen,t:number,r:number,image:HTMLImageElement,color:string,unit?:()=>void){
  const {height,scale,tilt,spin,after}=chipPose(t)
  c.save()
  c.scale(r,r)
  c.save()
  c.translate(.25*height,.13+.23*height)
  c.scale(1+.48*height,.84+.26*height)
  const shadow=c.createRadialGradient(0,0,.4,0,0,1.32)
  shadow.addColorStop(0,'#000e')
  shadow.addColorStop(1,'#0000')
  c.globalAlpha*=(.94-.56*height)*(1-after)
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
  c.translate(-.08*height,-1.2*height)
  c.rotate(spin)
  c.scale(scale,scale)
  c.scale(1,Math.cos(tilt))
  if(unit){
    // Use precisely the battle portrait, including the user's frame and stat badges.
    c.scale(1/173,1/173)
    unit()
  }else{
    c.scale(1/100,1/100)
    face(c,image,90,color)
  }
  c.restore()
}

export function chipArrival({c,a,t,art}:Pick<Stage,'c'|'a'|'t'|'art'>,unit?:()=>void){
  const {x,y,r}=a.unit.pose
  const fly=smooth(t/.24),blend=smooth((t-.11)/.14)
  if(blend<1&&!a.unit.card.profile?.cardExit){
    const w=mix(a.from.width,2.42*r,fly)
    c.save()
    c.translate(mix(a.from.x-x,-.08*r,fly),mix(a.from.y-y,-1.2*r,fly))
    c.rotate(mix(a.from.angle,-.11,fly))
    c.globalAlpha*=1-blend
    c.drawImage(art.full,-w/2,-w*.76,w,w*1.52)
    c.restore()
  }
  c.save()
  c.globalAlpha*=blend
  chip(c,t,r,art.image,art.color,unit)
  c.restore()
}
