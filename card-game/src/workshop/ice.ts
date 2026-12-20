import {defaults,isFrost,type Profile as Frost} from '../animation/frost.ts'
import {isIce,type IceKind} from '../animation/ice.ts'
import {iceVariant} from '../domain/iceFx.ts'
import type {LayerFx} from '../domain/actionFx.ts'

export const format='voidbreakers.ice.v1'
type Profile={format:typeof format,variant:IceKind,flightMs:number,intensity:number,fresh:boolean}
const within=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max
export function readIce(text:string):Profile|Frost{
  const p=JSON.parse(text)
  const group=p?.format==='voidbreakers.frost.v1'
  const valid=group?isFrost(p.variant)&&within(p.volume,0,100)&&within(p.density,10,150):
    p?.format===format&&isIce(p.variant)
  if(!valid||!within(p.flightMs,group?400:180,group?1800:900)||p.flightMs%20||
    !within(p.intensity,0,150)||typeof p.fresh!=='boolean')throw new Error('Неверный профиль льда')
  return p
}

export const iceKey=(kind:string)=>'voidbreakers.sandbox.ice.'+kind
type Look={intensity:number,density:number,volume:number}

// Snapshot only cosmetic settings, once per variant in this view.
export function iceProfiles(read:(key:string)=>string|null){
  const saved=new Map<string,Look>()
  return (fx:LayerFx):Look=>{
    const kind=iceVariant(fx)
    if(!kind)return {intensity:100,density:100,volume:72}
    let base=saved.get(kind)
    if(!base){
      base=isFrost(kind)?defaults(kind):{intensity:100,density:100,volume:72}
      try{
        const raw=read(iceKey(kind))
        const p=raw?readIce(raw):undefined
        if(p?.variant===kind){
          base.intensity=p.intensity
          if('density' in p){base.density=p.density;base.volume=p.volume}
        }
      }catch{}
      saved.set(kind,base)
    }
    return {intensity:fx.iceIntensity??base.intensity,density:fx.iceDensity??base.density,volume:fx.iceVolume??base.volume}
  }
}
