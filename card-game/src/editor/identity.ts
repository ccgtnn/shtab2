import {factionNames,paths,schools,rarities,tint,type Faction,type Archetype,type School,type Rarity} from '../domain/factions.ts'
import type {Card} from '../domain/cards.ts'

export function identityFields(el:(id:string)=>HTMLElement,change:(auto:boolean)=>void){
  const field=(key:string)=>el(key) as HTMLSelectElement
  const faction=field('faction'),path=field('archetype'),school=field('school'),rarity=field('rarity')
  function fill(select:HTMLSelectElement,values:Record<string,string>){
    select.replaceChildren(...Object.entries(values).map(([id,label])=>new Option(label,id)))
  }
  fill(faction,factionNames)
  fill(school,schools)
  fill(rarity,rarities)
  function refresh(){
    fill(path,paths(faction.value as Faction))
    path.disabled=path.options.length===1
  }
  faction.onchange=()=>{refresh();change(true)}
  school.onchange=path.onchange=rarity.onchange=()=>change(false)
  function show(card:Card){
    faction.value=card.faction!
    refresh()
    path.value=card.archetype!
    school.disabled=school.parentElement!.hidden=card.kind!=='spell'
    school.value=card.school??'none'
    rarity.value=card.rarity!
  }
  function read(){
    return {faction:faction.value as Faction,archetype:path.value as Archetype,rarity:rarity.value as Rarity,
      school:school.disabled||school.value==='none'?undefined:school.value as School}
  }
  function paint(card:Card){
    el('classTint').style.background=tint(card)
    el('category').textContent=[card.token?'Токен':card.kind==='creature'?'Существо':card.kind==='weapon'?'Оружие':'Заклинание',rarities[card.rarity!]].join(' · ')
    el('category').dataset.rarity=card.rarity
  }
  return {read,show,paint}
}
