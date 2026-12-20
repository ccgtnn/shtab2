import {bleed} from '../states/bleed.ts'
import {bleedPhase,dropPose,type Appearance,type Demo} from '../states/model.ts'
import {stamp} from '../states/shared.ts'
import {dropMotion} from './flow.ts'

export type Blood=Appearance & {bleedRounds:number,flowSpeed:number,dropTravel:number,countSize:number,dropMotion:'flow'|'drip'|'beat'}
type Pen=CanvasRenderingContext2D

function counter(c:Pen,value:number){
  const text=String(value)
  c.font='bold 119px Georgia,serif'
  c.textAlign='center'
  c.textBaseline='alphabetic'
  const ink=c.measureText(text)
  const y=27+(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2
  c.lineJoin='round'
  c.lineWidth=12
  c.strokeStyle='#430013'
  c.strokeText(text,0,y,109)
  c.fillStyle='#fffcef'
  c.fillText(text,0,y,109)
}

export function blood(s:Blood,demo:Demo|undefined,ratio:number){
  if(!s.bleedPower||(!s.bleed&&!demo))return
  const effect=bleed[s.bleedStyle],layer=stamp(effect)
  const local={...s,dropX:0,dropY:0}
  return (c:Pen,time:number,slot:number,phase=time)=>{
    const {running,level,burst}=bleedPhase(s.bleed,demo,phase)
    if(!s.bleed&&!running)return false
    const {dy,tail,bead,alpha,zoom}=dropMotion(s,time,slot)
    const t=time*s.flowSpeed/100
    const scale=dropPose(s,t,burst).scale
    c.save()
    c.scale(1.36,1.36)
    c.translate(s.dropX*ratio,s.dropY)
    c.globalAlpha*=level*s.bleedPower/100
    if(tail>0){
      c.beginPath()
      c.moveTo(0,-scale*100)
      c.quadraticCurveTo(-1,-scale*50, -scale*23,dy-scale*46)
      c.lineTo(scale*23,dy-scale*46)
      c.quadraticCurveTo(1,-scale*50,0,-scale*100)
      c.fillStyle='#ab001e'
      c.fill()
    }
    if(alpha>0){
      c.save()
      c.globalAlpha*=alpha
      c.fillStyle='#e60b2b'
      c.beginPath()
      c.arc(0,18*s.dropTravel/100+scale*81+bead,scale*16,0,Math.PI*2)
      c.fill()
      c.restore()
    }
    c.translate(0,dy)
    c.scale(zoom,zoom)
    c.save()
    effect.paint(c,layer,t,1,burst,local)
    c.restore()
    c.scale(scale*s.countSize/100,scale*s.countSize/100)
    c.globalAlpha=level*Math.min(1,s.bleedPower/55)
    counter(c,s.bleedRounds)
    c.restore()
    return running||s.flowSpeed>0
  }
}
