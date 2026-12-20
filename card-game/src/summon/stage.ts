import {smooth,mix,type Arrival} from '../animation/summon.ts'
import type {Art,Effects} from './art'
import {halo,ring} from './effects.ts'

export type Pen=CanvasRenderingContext2D
export type Stage={c:Pen,a:Arrival,t:number,art:Art,fx:Effects,strength:number}
export const tau=2*Math.PI
export const fade=(t:number,start:number,end:number)=>smooth((t-start)/(end-start))
export const pulse=(t:number,peak:number,width:number)=>Math.exp(-(((t-peak)/width)**2))
export function noise(i:number){
  const x=Math.sin(i*89.42+7)*43758.54
  return x-Math.floor(x)
}
export function light(c:Pen,image:HTMLCanvasElement,x:number,y:number,w:number,h:number,alpha:number,angle=0){
  if(alpha<=0||w<=0||h<=0)return
  c.save()
  c.globalCompositeOperation='lighter'
  c.globalAlpha*=Math.min(1,alpha)
  c.translate(x,y)
  c.rotate(angle)
  c.drawImage(image,-w/2,-h/2,w,h)
  c.restore()
}
export function wave(c:Pen,r:number,u:number,color:string,power:number){
  if(u<=0||u>=1)return
  c.save()
  c.globalAlpha=Math.min(1,power*(1-u)**1.5)
  c.shadowBlur=16
  c.shadowColor=color
  const radius=r*(.6+3.6*Math.sqrt(u))
  ring(c,radius,color,r*.16*(1-u))
  ring(c,radius*.9,'#fffce8',1)
  c.restore()
}
export function ingress({c,a,t,art}:Stage,color:string){
  if(t>=.26||a.unit.card.profile?.cardExit)return
  const {x,y,r}=a.unit.pose
  const f=a.from,k=fade(t,0,.26)
  const w=mix(f.width,r*.4,k)
  c.save()
  c.translate((f.x-x)*(1-k),(f.y-y)*(1-k)-Math.sin(k*Math.PI)*r*.65)
  c.rotate(f.angle*(1-k))
  halo(c,0,0,w,color,k)
  c.globalAlpha=1-k
  c.drawImage(a.intro?art.gold:art.full,-w/2,-w*.76,w,w*1.52)
  c.restore()
}
