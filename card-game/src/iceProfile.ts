import {defaults,isFrost,type Profile as Frost,type School} from './animation/frost.ts'
import {copySettings} from './copySettings.ts'
import {isIce,shardPreset,type IceKind} from './animation/ice.ts'

import {format,iceKey,readIce} from './workshop/ice.ts'
export {readIce} from './workshop/ice.ts'
type Profile=Extract<ReturnType<typeof readIce>,{format:typeof format}>

export function iceFiles(select:HTMLSelectElement,flight:HTMLInputElement,power:HTMLInputElement,
  fresh:HTMLInputElement,refresh:()=>void){
  const panel=document.getElementById('ice-files')!
  const file=document.querySelector<HTMLInputElement>('#ice-file')!
  const output=document.getElementById('ice-status')!
  const fallback=document.querySelector<HTMLTextAreaElement>('#ice-text')!
  const volume=document.querySelector<HTMLInputElement>('#frost-volume')!
  const density=document.querySelector<HTMLInputElement>('#frost-density')!
  const saved=new Map<School|IceKind,Frost|Profile>()
  let last='',previous=440,oldPower=100,oldFresh=true
  function frost(variant:School):Frost{
    return {...defaults(variant),flightMs:flight.valueAsNumber,intensity:power.valueAsNumber,
      volume:volume.valueAsNumber,density:density.valueAsNumber,fresh:fresh.checked}
  }
  function current(kind=select.value):Profile|Frost{
    if(isFrost(kind))return frost(kind)
    return {format,variant:kind as IceKind,flightMs:flight.valueAsNumber,
      intensity:power.valueAsNumber,fresh:fresh.checked}
  }
  function shared(kind:string){
    try{
      const raw=localStorage.getItem(iceKey(kind))
      const profile=raw?readIce(raw):undefined
      if(profile?.variant===kind)return profile
    }catch{}
  }
  function sync(loaded?:Profile|Frost){
    const kind=select.value
    if(last!==kind||loaded){
      if(isFrost(last)||isIce(last))saved.set(last,current(last))
      else{previous=flight.valueAsNumber;oldPower=power.valueAsNumber;oldFresh=fresh.checked}
      const group=isFrost(kind)
      const p=loaded??(group?saved.get(kind)??shared(kind)??defaults(kind):isIce(kind)?saved.get(kind)??shared(kind)??{
        format,variant:kind,flightMs:kind==='shard'?shardPreset.flightMs:kind==='snow'?660:440,
        intensity:kind==='shard'?shardPreset.intensity:100,fresh:true
      }:undefined)
      flight.min=group?'400':'180'
      flight.max=group?'1800':'900'
      if(p||isFrost(last)||isIce(last)){
        flight.valueAsNumber=p?.flightMs??previous
        power.valueAsNumber=p?.intensity??oldPower
        fresh.checked=p?.fresh??oldFresh
      }
      if(p&&'density' in p){
        density.valueAsNumber=p.density
        volume.valueAsNumber=p.volume
      }
      document.getElementById('frost-options')!.hidden=!group
      document.getElementById('ice-label')!.textContent=group?'До удара':'Полёт'
      last=kind
    }
    document.getElementById('density-value')!.textContent=density.value+'%'
    document.getElementById('volume-value')!.textContent=volume.value+'%'
  }
  density.oninput=volume.oninput=()=>{sync();clear()}
  function clear(){fallback.hidden=true;output.textContent=''}
  fresh.onchange=clear
  function share(reset:boolean){
    clear()
    const data=current()
    try{
      if(reset)localStorage.removeItem(iceKey(data.variant))
      else localStorage.setItem(iceKey(data.variant),JSON.stringify(data))
      output.textContent=reset?'Профиль варианта сброшен. Открой конструктор заново.':
        'Сохранено для этого варианта. Открой конструктор заново. Время задаёт карта.'
    }catch{output.textContent='Не удалось сохранить профиль в браузере.'}
  }
  document.getElementById('ice-share')!.onclick=()=>share(false)
  document.getElementById('ice-reset')!.onclick=()=>share(true)
  document.getElementById('ice-copy')!.onclick=()=>copySettings(current(),output,fallback)
  document.getElementById('ice-save')!.onclick=()=>{
    const data=current()
    const link=document.createElement('a')
    link.download='voidbreakers-ice-'+data.variant+'.json'
    link.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data,null,2))
    link.click()
  }
  document.getElementById('ice-load')!.onclick=()=>file.click()
  file.onchange=async()=>{
    const selected=file.files?.[0]
    if(!selected)return
    file.value=''
    clear()
    try{
      if(selected.size>16384)throw new Error()
      const p=readIce(await selected.text())
      select.value=p.variant
      sync(p)
      refresh()
      output.textContent='Настройки льда загружены'
    }catch{output.textContent='Не удалось прочитать профиль льда. Проверь файл JSON.'}
  }
  return {panel,clear,sync,frost}
}
