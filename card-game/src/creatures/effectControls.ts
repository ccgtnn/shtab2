import {stateNames,powerKey} from '../scene/states/model.ts'
import type {PreviewState as State} from '../scene/creature/veil.ts'
import type {Settings} from './settings.ts'
import {active,effects,sections,type Effect,type Section} from './sections.ts'

export function isEffect(id:string):id is State{
  return id==='cloak'||stateNames.some(key=>key===id)
}
export function effectControls(choose:(key:Effect)=>void){
  const tabs=document.querySelector('#fxTabs')!
  const updates=effects.map(key=>{
    const tab=document.createElement('button')
    tab.textContent=sections[key].title
    tab.dataset.effect=key
    tab.onclick=()=>choose(key)
    tabs.append(tab)
    return (page:Section,current:Settings,mixed:(k:Effect)=>boolean)=>{
      const partial=mixed(key)
      const on=active(key,current)
      tab.setAttribute('aria-pressed',partial?'mixed':String(on))
      tab.classList.toggle('chosen',page===key)
      tab.title=partial?'Включить для всех':on?'Выключить':'Включить'
      tab.classList.toggle('zero',isEffect(key)&&key!=='cloak'&&on&&!current[powerKey(key)])
    }
  })
  return (page:Section,current:Settings,mixed:(k:Effect)=>boolean)=>{
    for(const update of updates)update(page,current,mixed)
  }
}
