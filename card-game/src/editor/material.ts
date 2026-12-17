import {materialNames,type BodyMaterial} from '../domain/combatFx.ts'
import type {Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'
import {materialFor} from '../animation/material.ts'
import {presets} from '../animation/presets.ts'
import {play,unlockImpact} from '../audio.ts'

export function materialField(el:(id:string)=>HTMLElement,commit:(patch:Edit)=>void){
  const select=el('bodyMaterial') as HTMLSelectElement
  const auto=new Option('Авто','')
  select.add(auto)
  for(const [id,name] of Object.entries(materialNames))select.add(new Option(name,id))
  select.onchange=()=>commit({material:(select.value||undefined) as BodyMaterial|undefined})
  let art=''
  el('listenMaterial').onclick=async()=>{
    const audio=unlockImpact()
    if(!audio)return
    const material=materialFor(art,select.value as BodyMaterial||undefined)
    if(audio.ctx.state==='suspended')await audio.ctx.resume()
    play({material,params:presets.medium},true)
  }
  return (card:Card)=>{
    el('materialRow').hidden=card.kind!=='creature'
    if(card.kind!=='creature')return
    art=card.art
    const tone=materialFor(art)
    auto.text='Авто · '+materialNames[tone==='shield'?'energy':tone]
    select.value=card.material??''
  }
}
