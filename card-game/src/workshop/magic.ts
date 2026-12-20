import {boltVoices,percentIn,spellVariant,type MagicOptions} from '../domain/magicFx.ts'
import type {LayerFx} from '../domain/actionFx.ts'

type Profile={intensity:number,levels?:number[],boltVoice?:MagicOptions['boltVoice']}
export const magicKey=(kind:string)=>'voidbreakers.sandbox.magic.'+kind
export function readMagic(raw:string|null):Profile|undefined{
  if(!raw)return
  try{
    const p=JSON.parse(raw)
    if(!percentIn(p?.intensity,150))return
    if(p.boltVoice!==undefined&&(typeof p.boltVoice!=='string'||!Object.hasOwn(boltVoices,p.boltVoice)))return
    if(p.levels!==undefined&&(!Array.isArray(p.levels)||p.levels.length!==7||!p.levels.every((n:unknown)=>percentIn(n))))return
    return {intensity:p.intensity,boltVoice:p.boltVoice,levels:p.levels}
  }catch{return}
}
export function magicProfiles(read:(key:string)=>string|null){
  const cache=new Map<string,Profile|undefined>()
  function saved(key?:string){
    if(!key)return
    if(!cache.has(key)){
      try{cache.set(key,readMagic(read(magicKey(key))))}catch{cache.set(key,undefined)}
    }
    return cache.get(key)
  }
  return (fx:LayerFx)=>{
    const audio=saved(spellVariant(fx,fx.sound))
    return {intensity:fx.magicIntensity??saved(spellVariant(fx))?.intensity??100,
      volume:fx.magicVolume??100,boltVoice:fx.boltVoice??audio?.boltVoice??'double',
      levels:audio?.levels,profile:fx.stormProfile}
  }
}
