import {chip} from '../summon/chipArrival.ts'
import {PlayTrack,playPose,type Places} from '../animation/playFx.ts'
import {chipKnock,playAbsorb,playDeath,tokenArrival} from '../audio.ts'

const colors={ice:'#68ddff',ember:'#ff6938',arcane:'#ca83ff',sun:'#ffce59',jade:'#4fffb8'}
const tau=2*Math.PI
export function advancePlay(track:PlayTrack,dt:number){
  return track.advance(dt,sound=>{
    if(sound==='knock')chipKnock()
    if(sound==='rise')tokenArrival()
    if(sound==='absorb')playAbsorb(55)
    if(sound==='mist'||sound==='burn')playDeath(sound,false,400)
  })
}
export function drawPlay(c:CanvasRenderingContext2D,phase:ReturnType<typeof advancePlay>,places:Places,image?:HTMLImageElement,unit?:()=>void){
  if(!phase)return false
  const {step,progress:p}=phase
  if(step.motion==='off')return true
  const pose=playPose(step,p,places)
  if(step.motion==='drop'){
    if(image){
      c.save()
      c.translate(pose.x,pose.y)
      c.globalAlpha*=Math.min(1,p*9,unit?1:(1-p)*7)
      chip(c,p,pose.r,image,colors[step.tint],unit)
      c.restore()
    }
    return true
  }
  const nova=step.motion==='nova',seal=step.motion==='seal'
  const fade=Math.sin(Math.PI*p)
  const radius=nova?.68+1.1*(1-(1-p)**3):seal?1.1+.12*fade:1.65-.78*p
  c.save()
  c.translate(pose.x,pose.y)
  c.scale(pose.r,pose.r)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=fade
  const color=colors[step.tint]
  const glow=c.createRadialGradient(0,0,0,0,0,radius*1.24)
  glow.addColorStop(0,color+'00')
  glow.addColorStop(.8,color+'65')
  glow.addColorStop(1,color+'00')
  c.fillStyle=glow
  c.fillRect(-3,-3,6,6)
  c.strokeStyle=color
  c.lineWidth=.038
  c.rotate(p*(seal?1:4))
  for(let i=0;i<2;i++){
    c.beginPath()
    c.arc(0,0,radius-i*.09,0,tau)
    c.stroke()
    c.strokeStyle='#ffffffac'
    c.lineWidth=.012
  }
  const count=seal?8:nova?24:6
  c.fillStyle=color
  for(let i=0;i<count;i++){
    c.rotate(tau/count)
    c.beginPath()
    if(seal){
      c.moveTo(radius-.23,0);c.lineTo(radius,.065);c.lineTo(radius+.2,0);c.lineTo(radius,-.065)
      c.closePath()
    }else if(nova){
      const start=radius*(.7+(i%3)*.09)
      c.moveTo(start,0);c.lineTo(radius+.42*fade*(i%2+1),0)
    }else{
      c.moveTo(radius,0);c.bezierCurveTo(radius,.6,.4,1.4,0,1.5)
    }
    c.stroke()
    c.beginPath();c.arc(radius,0,seal?.05:.03,0,tau);c.fill()
  }
  c.restore()
  return true
}
