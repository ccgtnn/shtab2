import {classes,factions,rarities,tint,type Faction,type Job,type Rarity} from '../domain/factions.ts'
import type {Card} from '../domain/cards.ts'

export function identityFields(el:(id:string)=>HTMLElement,change:(auto:boolean)=>void){
  const faction=el('faction') as HTMLSelectElement
  const job=el('job') as HTMLSelectElement
  const rarity=el('rarity') as HTMLSelectElement
  faction.add(new Option('Нейтральная','neutral'))
  for(const [id,f] of Object.entries(factions))faction.add(new Option(f.name,id))
  for(const [id,name] of Object.entries(rarities))rarity.add(new Option(name,id))
  function jobs(){
    const id=faction.value as Faction
    job.disabled=id==='neutral'
    job.replaceChildren(new Option(job.disabled?'Без класса':'Общая фракции','shared'))
    if(id!=='neutral')for(const key of factions[id].classes)job.add(new Option(classes[key][0],key))
  }
  faction.onchange=()=>{jobs();change(true)}
  job.onchange=()=>change(true)
  rarity.onchange=()=>change(false)
  function show(card:Card){
    faction.value=card.faction!
    jobs()
    job.value=card.job!
    rarity.value=card.rarity!
  }
  function read(){
    return {faction:faction.value as Faction,job:job.value as Job,rarity:rarity.value as Rarity}
  }
  function paint(card:Card){
    el('classTint').style.background=tint(card)
    el('category').textContent=[card.token?'Токен':card.kind==='creature'?'Существо':'Заклинание',rarities[card.rarity!]].join(' · ')
    el('category').dataset.rarity=card.rarity
  }
  return {read,show,paint}
}
