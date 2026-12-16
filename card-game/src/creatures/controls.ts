import {ranges} from '../ranges.ts'
import {choices,groups,type Settings} from './settings.ts'
import type {CategoryId} from './comparisons.ts'

type Key=keyof Settings
type Form={
  current:()=>Settings,mixed:(k:Key)=>boolean,change:(k:Key,drag?:boolean)=>void,
  reset:(keys:Key[])=>void,category:()=>CategoryId|undefined,locked:()=>boolean
}
type Updates=Array<()=>void>
const labels={silence:'Безмолвие',finish:'Фактура',taunt:'Провокация',tauntStyle:'Щит',legendStyle:'Оформление',face:'Портрет',side:'Сторона',frame:'Рамка',shape:'Форма',style:'Медальоны',state:'Состояние'}
function selectors(form:Form,updates:Updates){
  const {current,change,mixed}=form
  const rarity=document.querySelector<HTMLSelectElement>('#rarity')!
  const different=()=>Object.assign(new Option('Разные',''),{disabled:true})
  rarity.add(different())
  rarity.onchange=()=>{
    current().legend=rarity.selectedIndex===1
    change('legend')
  }
  updates.push(()=>rarity.selectedIndex=mixed('legend')?2:Number(current().legend))
  for(const k of Object.keys(choices) as (keyof typeof choices)[]){
    const label=document.createElement('label')
    const select=document.createElement('select')
    select.setAttribute('aria-label',labels[k])
    for(const [id,title] of Object.entries(choices[k]))select.add(new Option(title,id))
    select.add(different())
    label.append(labels[k],select)
    document.querySelector('#choices')!.append(label)
    select.onchange=()=>{
      Object.assign(current(),{[k]:select.value})
      change(k)
    }
    updates.push(()=>{
      select.value=mixed(k)?'':current()[k]
      label.hidden=(k==='side'&&form.locked())||(k==='legendStyle'&&!visible(form,'goldWidth'))||
        ((k==='tauntStyle'||k==='finish')&&!visible(form,'relief'))
    })
  }
}

function visible(form:Form,key:Key){
  const s=form.current(),id=form.category()
  if(key==='chainSize')return s.silence!=='off'||form.mixed('silence')||id==='silence'
  if(key==='relief')return s.taunt!=='none'||form.mixed('taunt')||
    id==='taunts'||id==='knights'||id==='finishes'||id==='silence'
  if(key==='goldWidth')return s.legend||form.mixed('legend')||id==='rarity'||id==='taunts'
  return true
}

function toggles(form:Form,updates:Updates,group:HTMLElement){
  for(const key of ['legendAnimate','orbit'] as const){
    const label=document.createElement('label')
    const toggle=document.createElement('input')
    toggle.type='checkbox'
    label.append(key==='legendAnimate'?'Блик на рамке':'Эффект «Орбита»',toggle)
    group.append(label)
    toggle.onchange=()=>{
      form.current()[key]=toggle.checked
      form.change(key)
    }
    updates.push(()=>{
      toggle.checked=form.current()[key]
      toggle.indeterminate=form.mixed(key)
    })
  }
}

export function controls(form:Form){
  const {current,change,mixed}=form
  const updates:Updates=[]
  selectors(form,updates)
  for(const [title,fields] of Object.entries(groups)){
    const group=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent=title
    group.append(summary)
    document.querySelector('#sliders')!.append(group)
    const first=fields[0][0]
    const keys:Key[]=fields.map(f=>f[0])
    updates.push(()=>group.hidden=!visible(form,first))
    if(first==='goldWidth'){
      toggles(form,updates,group)
      keys.push('legendAnimate','orbit')
    }
    for(const [key,name,min,max] of fields){
      if(max===999){
        const label=document.createElement('label')
        const input=document.createElement('input')
        Object.assign(input,{type:'number',min,max,inputMode:'numeric',placeholder:'Разные'})
        label.append(name,input)
        group.append(label)
        input.oninput=()=>{
          if(!input.validity.valid||!input.value)return
          current()[key]=input.valueAsNumber
          change(key,true)
        }
        input.onchange=()=>input.value=mixed(key)?'':String(current()[key])
        updates.push(()=>input.value=mixed(key)?'':String(current()[key]))
      }else{
        const unit=max>=50?'%':''
        const [update]=ranges(group,[[key,name,min,max,1,unit]],current,k=>{
          if(k==='ratio')return current().shape!=='circle'||mixed('shape')
          if(k==='orbitPower')return current().orbit||mixed('orbit')
          if(k==='motion'||k==='speed')return current().frame==='D'||mixed('frame')||form.category()==='frames'
          return true
        })
        const label=group.lastElementChild!
        label.addEventListener('input',()=>change(key,true))
        updates.push(()=>{update();if(mixed(key))label.querySelector('span')!.textContent='Разн.'})
      }
    }
    const reset=document.createElement('button')
    reset.textContent='Сбросить группу'
    reset.onclick=()=>form.reset(keys)
    group.append(reset)
  }
  return ()=>updates.forEach(update=>update())
}
