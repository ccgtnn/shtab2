import {tribes,toRules} from '../domain/abilityBuilder.ts'
import type {Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'

export function creatureProperties(el:(id:string)=>HTMLElement,current:()=>Card,update:(patch:Edit)=>boolean){
  const tribe=el('tribe') as HTMLSelectElement
  tribe.add(new Option('Без типа',''))
  for(const [key,title] of Object.entries(tribes))tribe.add(new Option(title,key))
  const amounts=['armor','spellPower'] as const
  const input=(key:typeof amounts[number])=>el(key) as HTMLInputElement
  function show(card:Card){
    el('creatureProperties').hidden=card.kind!=='creature'
    if(card.kind!=='creature')return
    tribe.value=card.tribe??''
    for(const key of amounts)input(key).value=String(card.abilities?.[key]??0)
  }
  function change(){
    const card=current()
    if(card.kind!=='creature')return
    const recipe=card.recipe
    const values=recipe?{...recipe.passive}:toRules(card)
    if(tribe.value)values.tribe=tribe.value as keyof typeof tribes
    else delete values.tribe
    for(const key of amounts){
      const field=input(key)
      if(!field.reportValidity())return show(card)
      if(field.valueAsNumber)values[key]=field.valueAsNumber
      else delete values[key]
    }
    if(!recipe){
      if(!update({rules:values}))show(card)
      return
    }
    const next={...recipe}
    if(Object.keys(values).length)next.passive=values
    else delete next.passive
    if(!update({recipe:next}))show(card)
  }
  tribe.onchange=change
  for(const key of amounts)input(key).onchange=change
  return show
}
