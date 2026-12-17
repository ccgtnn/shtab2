import {mist} from './fog.ts'
import {cloakLevel} from '../../animation/reaction.ts'
import {veilLight,type Veil} from '../states/cloak.ts'
import type {Demo,Demos,State} from '../states/model.ts'
import {outline} from './portrait.ts'
import type {Geometry} from './geometry.ts'

export type Mask=(Veil | (Omit<Veil,'cloakStyle'> & {cloakStyle:'D'})) & {cloak:boolean}
export type PreviewState=State|'cloak'
export type Previews=Demos & {cloak?:Demo}
export function veilPhase(s:Pick<Mask,'cloak'|'cloakSpeed'>,demo:Demo|undefined,time:number){
  const base=Number(s.cloak),age=demo?time-demo.start:Infinity
  if(age<0||age>=2)return {level:base,running:s.cloak&&s.cloakSpeed>0}
  return {level:cloakLevel(base,1-base,Math.min(age,2-age)),running:true}
}

type Pen=CanvasRenderingContext2D
type Face=((c:Pen)=>void)&{source:HTMLCanvasElement}
export function maskedFace(s:Mask & Geometry,face:Face,demo?:Demo){
  if(!s.cloak&&!demo)return
  const path=outline(s)
  return (c:Pen,time:number,slot:number)=>{
    const {level,running}=veilPhase(s,demo,time)
    c.save()
    c.globalAlpha*=1-level*s.transparency/100
    face(c)
    c.restore()
    if(level>0){
      c.save()
      c.clip(path)
      c.scale(136,136)
      if(s.cloakStyle==='D')mist(c,time,slot,s.cloakSpeed,level*s.cloakPower/100)
      else veilLight(c,face.source,s,level,time+slot*1.37)
      c.restore()
    }
    return running
  }
}
