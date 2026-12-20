import {presets,timing} from '../animation/presets.ts'
import {routeDefaults} from '../animation/route.ts'
import type {Material} from '../animation/material.ts'
import {validStrike,type StrikeProfile} from '../domain/strikeFx.ts'
import type {ActionFx,LayerFx} from '../domain/actionFx.ts'

export const strikeKey=(weight:string)=>'voidbreakers.sandbox.strike.'+weight
export function readStrike(raw:string|null){
  try{
    const p=raw&&JSON.parse(raw)
    if(validStrike(p))return p
  }catch{}
}
export function strikeProfiles(read:(key:string)=>string|null){
  const cache=new Map<string,StrikeProfile>()
  function strike(fx:LayerFx,target:Material='flesh'){
    const key=fx.visual==='strike'&&fx.variant&&Object.hasOwn(presets,fx.variant)?fx.variant as keyof typeof presets:'medium'
    if(!cache.has(key)){
      try{cache.set(key,readStrike(read(strikeKey(key)))??{})}catch{cache.set(key,{})}
    }
    const {material:body,mode,bend,lean,trail,...impact}={...cache.get(key),...fx.strike}
    const material=body&&body!=='auto'?body:target
    const route={mode:mode??routeDefaults.mode,bend:bend??100,lean:lean??100,trail:trail??100,color:parseInt(fx.color.slice(1),16)}
    return {body:body??'auto',params:{...presets[key],...impact},material,voice:fx.strikeVoice??material,route}
  }
  function resolveStrike(fx:ActionFx):ActionFx{
    const base=fx.visual==='strike'?{...fx,ms:timing(strike(fx).params).contact}:fx
    return fx.extra?.effect.visual==='strike'?{...base,extra:{...fx.extra,effect:resolveStrike(fx.extra.effect)}}:base
  }
  return {strike,resolveStrike}
}
