import {clearIce,iceControl,iceFields,iceVariant} from '../domain/iceFx.ts'
import type {LayerFx} from '../domain/actionFx.ts'
import type {CardArt} from '../workshop/cardArt.ts'

type Slider=(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix:string)=>void

export function iceSliders(body:HTMLElement,art:CardArt,layer:LayerFx,second:boolean,slider:Slider,update:(fx:LayerFx)=>void){
  if(!iceVariant(layer))return
  const {intensity,density,volume}=art.style.ice(layer)
  const values={iceIntensity:intensity,iceDensity:density,iceVolume:volume}
  for(const [key,label,min,max] of iceFields){
    if(iceControl(layer,key))slider(label+(second?' второго эффекта':''),values[key],min,max,
      value=>update({...layer,[key]:value}),'%')
  }
  if(iceFields.some(([key])=>layer[key]!==undefined)){
    const reset=document.createElement('button')
    reset.type='button'
    reset.textContent='Вернуть профиль льда'+(second?' второго эффекта':'')
    reset.onclick=()=>{
      const next={...layer}
      clearIce(next)
      update(next)
    }
    body.append(reset)
  }
}
