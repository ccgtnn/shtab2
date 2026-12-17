import {appearance,isStylePage,styleKeys,writeStyle,type Styles,type Tier,type StylePage} from './rarityEffects.ts'
import type {Section,Key} from './sections.ts'
import type {Settings} from './settings.ts'

export function rarityPanel(refresh:()=>void){
  const panel=document.querySelector<HTMLElement>('#byRarity')!
  const select=panel.querySelector('select')!
  const info=panel.querySelector('p')!
  let section:StylePage|undefined
  let tier:Tier|'base'='base'
  let previous:Styles|undefined
  select.onchange=()=>{tier=select.value as typeof tier;refresh()}
  function sync(page:Section,styles:Styles,base:Settings,current:Settings,selected:boolean){
    const next=!selected&&isStylePage(page)?page:undefined
    const natural=base.legend?'legend':'normal'
    if(previous!==styles||section!==next)tier=next&&styles[natural][next]?natural:'base'
    previous=styles
    section=next
    panel.hidden=!section
    document.querySelector('#groupReset')!.textContent=section&&tier!=='base'?'Вернуть общее оформление':'Сбросить раздел'
    if(selected)return current
    if(!section)return appearance(current,styles)
    select.value=tier
    const names=[styles.normal[section]?'обычные':'',styles.legend[section]?'легендарные':''].filter(Boolean)
    info.textContent=names.length?'Свои настройки · '+names.join(' и '):'Общие настройки для обеих редкостей'
    const result=appearance({...current,legend:tier==='base'?base.legend:tier==='legend'},styles,tier==='base'?section:undefined)
    const source=appearance({...base,legend:result.legend},styles,tier==='base'?section:undefined)
    for(const key of styleKeys(section))Object.assign(result,{[key]:source[key]})
    return result
  }
  function split(styles:Styles,patch:Partial<Settings>){
    if(!section||tier==='base')return patch
    writeStyle(styles,tier,section,patch)
    const rest={...patch}
    for(const key of styleKeys(section))delete rest[key]
    return rest
  }
  function reset(styles:Styles){
    if(!section||tier==='base')return false
    delete styles[tier][section]
    return true
  }
  return {sync,split,reset,scoped:(key:Key)=>!!section&&styleKeys(section).includes(key)}
}
