import type {Appearance} from './model.ts'
import {noise,tau,type Pen} from '../../summon/stage.ts'

export type Effect={
  stamp:(c:Pen)=>void
  paint:(c:Pen,layer:HTMLCanvasElement,t:number,level:number,burst:number,appearance:Appearance)=>void
}

// Local radius 100. Stamps are shared across portrait sizes and instances.
type Stamp=Pick<Effect,'stamp'>
const cache=new Map<Stamp,HTMLCanvasElement>()
export function stamp(effect:Stamp){
  let layer=cache.get(effect)
  if(!layer){
    layer=document.createElement('canvas')
    layer.width=layer.height=540
    const c=layer.getContext('2d')!
    c.setTransform(2,0,0,2,270,270)
    effect.stamp(c)
    cache.set(effect,layer)
  }
  return layer
}
export function draw(c:Pen,layer:HTMLCanvasElement,alpha:number){
  if(alpha<=0)return
  c.save()
  c.globalAlpha*=alpha
  c.drawImage(layer,-135,-135,270,270)
  c.restore()
}

// Fixed particle indices keep trajectories independent of the frame rate.
export function shatter(c:Pen,u:number,color:string,gold=false){
  if(u<=0||u>=1)return
  c.save()
  c.globalAlpha*=(1-u)**1.4
  for(let i=0;i<26;i++){
    const angle=i*2.4,seed=noise(i+13)
    const radius=(gold?109:79)+u*(19+seed*33)
    const size=(3+seed*8)*(1-u*.6)
    c.save()
    c.translate(radius*Math.cos(angle),radius*Math.sin(angle)+(gold?-12:23)*u*u)
    c.rotate(angle+u*(seed-.5)*tau)
    c.fillStyle=i%4?color:'#ffffff'
    c.beginPath()
    c.moveTo(-size,0)
    c.lineTo(size,-size*.45)
    c.lineTo(size*.4,size*.9)
    if(gold)c.lineTo(-size*.6,size*.7)
    c.closePath()
    c.fill()
    c.restore()
  }
  c.restore()
}
