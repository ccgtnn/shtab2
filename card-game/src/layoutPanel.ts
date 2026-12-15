import {layoutDefaults,type Layout} from './scene/layout'
import {ranges} from './tuning'

const fields=[
  ['hero','Размер героев',70,180,1,'%'],
  ['maximum','Макс. размер существ',60,140,1,'%'],
  ['rows','Между рядами',60,140,1,'%'],
  ['spacing','Между соседями',60,140,1,'%'],
  ['stats','Характеристики существ',70,140,1,'%'],
  ['health','Здоровье героев',70,150,1,'%'],
] as const

function load(key:string){
  const settings={...layoutDefaults}
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'{}')
    for(const [name,,min,max] of fields){
      const value=saved?.[name]
      if(Number.isInteger(value)&&value>=min&&value<=max)settings[name]=value
    }
  }catch{/* Storage may be disabled or contain invalid JSON. */}
  return settings
}

export function layoutPanel(apply:(layout:Layout)=>void){
  const sliders=document.querySelector<HTMLElement>('#layout-sliders')!
  const profile=document.querySelector<HTMLElement>('#layout-profile')!
  const status=document.querySelector<HTMLOutputElement>('#layout-status')!
  const fallback=document.querySelector<HTMLTextAreaElement>('#layout-values')!
  const profiles={
    phone:{title:'Телефон',key:'voidbreakers.sandbox.layout.phone'},
    desktop:{title:'ПК',key:'voidbreakers.sandbox.layout.desktop'},
  }
  const values={phone:load(profiles.phone.key),desktop:load(profiles.desktop.key)}
  let mode:keyof typeof profiles='desktop'
  const current=()=>values[mode]
  const refresh=ranges(sliders,fields,current)
  function sync(){
    profile.textContent=profiles[mode].title
    status.textContent=''
    fallback.hidden=true
    refresh.forEach(update=>update())
  }
  function change(){
    status.textContent=''
    fallback.hidden=true
    apply({...current()})
    try{localStorage.setItem(profiles[mode].key,JSON.stringify(current()))}
    catch{status.textContent='Сохранение недоступно. Изменения действуют до перезагрузки.'}
  }
  sliders.oninput=change
  document.querySelector<HTMLButtonElement>('#layout-reset')!.onclick=()=>{
    values[mode]={...layoutDefaults}
    sync()
    change()
  }
  document.querySelector<HTMLButtonElement>('#layout-copy')!.onclick=async()=>{
    const lines=fields.map(([name,title])=>title+' — '+current()[name]+'%')
    fallback.value=[profiles[mode].title,...lines].join('\n')
    try{
      await navigator.clipboard.writeText(fallback.value)
      status.textContent='Параметры скопированы'
      fallback.hidden=true
    }catch{
      status.textContent='Скопируйте выделенные параметры вручную'
      fallback.hidden=false
      fallback.select()
    }
  }
  sync()
  return ()=>{
    const next=innerWidth<=640&&innerHeight>=innerWidth?'phone':'desktop'
    if(mode!==next){mode=next;sync()}
    return {...current()}
  }
}
