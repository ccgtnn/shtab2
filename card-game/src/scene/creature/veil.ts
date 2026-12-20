import {mist} from './fog.ts'
import {cloakLevel} from '../../animation/reaction.ts'
import {veilLight,type Veil} from '../states/cloak.ts'
import type {Demo,Demos,State} from '../states/model.ts'
import {outline} from './portrait.ts'
import type {Geometry} from './geometry.ts'

export type Mask=(Veil | (Omit<Veil,'cloakStyle'> & {cloakStyle:'D'})) & {cloak:boolean}
export type PreviewState=State|'cloak'
export type Previews=Demos & {cloak?:Demo & {from?:number}}
export function veilPhase(s:Pick<Mask,'cloak'|'cloakSpeed'>,demo:Previews['cloak'],time:number){
  const base=Number(s.cloak),age=demo?time-demo.start:Infinity
  if(demo&&demo.action!=='play'&&age<.5)
    return {level:cloakLevel(demo.from??1-base,base,age),running:true}
  if(demo?.action!=='play'||age<0||age>=2)return {level:base,running:s.cloak&&s.cloakSpeed>0}
  return {level:cloakLevel(base,1-base,Math.min(age,2-age)),running:true}
}

type Pen=CanvasRenderingContext2D
type Face=((c:Pen)=>void)&{source:HTMLCanvasElement}
export function maskedFace(s:Mask & Geometry,face:Face,demo?:Previews['cloak']){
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

// Action layers run after the actors. Restore the table through the portrait
// instead of punching a transparent hole through the whole arena.
export function cloakActionLevel(ms:number,elapsed:number){
  return cloakLevel(0,1,Math.min(elapsed/ms,(ms+400-elapsed)/400))
}

export function cloakAction(c:Pen,background:HTMLCanvasElement,b:import('../aim.ts').Circle,
  unit:Mask & Geometry,fx:import('../../domain/actionFx.ts').LayerFx,elapsed:number,hero:boolean){
  const level=cloakActionLevel(fx.ms,elapsed)
  if(!level)return
  const style=fx.variant??unit.cloakStyle
  const power=fx.cloakPower??unit.cloakPower,speed=fx.cloakSpeed??unit.cloakSpeed
  const r=b.r*(hero?.89:136/173)
  c.translate(b.x,b.y-(hero?b.r*.05:0))
  c.scale(r/136,r/136)
  c.clip(outline(hero?{...unit,shape:'circle'}:unit))
  c.scale(136,136)
  const m=c.getTransform()
  if(style==='C'){
    if(!crop){
      const buffer=document.createElement('canvas')
      buffer.width=buffer.height=272
      crop=buffer.getContext('2d')!
    }
    crop.drawImage(c.canvas,m.e-m.a,m.f-m.d,2*m.a,2*m.d,0,0,272,272)
  }
  c.save()
  c.resetTransform()
  c.filter='none'
  c.globalAlpha=level*(fx.transparency??unit.transparency)/100
  c.drawImage(background,0,0)
  c.restore()
  const seconds=elapsed/1000
  if(style==='D')mist(c,seconds,0,speed,level*power/100)
  else if(style==='A'||style==='B'||style==='C')
    veilLight(c,style==='C'?crop!.canvas:c.canvas,{cloakStyle:style,cloakPower:power,cloakSpeed:speed,transparency:0},level,seconds)
}
let crop:CanvasRenderingContext2D|undefined
