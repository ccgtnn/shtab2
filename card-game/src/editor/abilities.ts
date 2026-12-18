import {recipeFields} from './recipeFields.ts'
import type {Card} from '../domain/cards.ts'
import {auras,cries,keywords,rattles,tokens,toRules,tribes,type Rules} from '../domain/abilityBuilder.ts'
import {samples,spellDamage} from '../domain/spellCards.ts'
import {editedCard,type Edits} from '../domain/edits.ts'

type El=(id:string)=>HTMLElement
const flags=Object.keys(keywords) as (keyof typeof keywords)[]
const options=(items:Record<string,string>)=>Object.entries(items).map(([id,title])=>new Option(title,id))
export function abilityFields(el:El,commit:(rules?:Rules,recipe?:Card['recipe'])=>void){
  const extra=el('recipeFields')
  const panel=el('abilityFields')
  const field=(id:string)=>el(id) as HTMLInputElement
  const val=(id:string)=>field(id).value
  const pick=(id:string,items:Record<string,string>,none='Нет')=>{
    const select=el(id) as HTMLSelectElement
    select.replaceChildren(...(none?[new Option(none,'')]:[]),...options(items))
  }
  pick('tribe',tribes,'Без типа')
  pick('cry',cries)
  pick('rattle',rattles)
  pick('aura',auras)
  pick('spell',Object.fromEntries(Object.entries(samples).map(([key,s])=>[key,s.name])),'')
  for(const k of flags){
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox'
    input.id='kw-'+k
    label.append(input,keywords[k])
    el('keywords').append(label)
  }
  let spell=false,token=false
  function visible(){
    el('spellFields').hidden=!spell
    el('unitFields').hidden=spell
    el('crySection').hidden=token
    const cry=val('cry'),rattle=val('rattle'),aura=val('aura')
    const label=(key:string,title:string)=>{
      const row=field(key).parentElement!
      row.hidden=!title
      row.querySelector('span')!.textContent=title
    }
    label('cryValue',({heal:'Лечение',boost:'Бонус атаки',destroy:'Минимум атаки',frostWave:'Урон каждому'} as Record<string,string>)[cry]??'')
    label('rattleValue',rattle&&rattle!=='summon'?'Урон':'')
    el('tokenFields').hidden=rattle!=='summon'
    label('auraValue',!aura||aura==='beastCharge'?'':aura==='discount'?'Скидка':'Бонус атаки')
    label('auraHealth',aura==='void'?'Бонус здоровья':'')
  }
  function read():Rules{
    if(spell)return {spell:val('spell') as Rules['spell'],damage:field('damage').valueAsNumber}
    const rules:Rules={}
    for(const k of flags)if(field('kw-'+k).checked)rules[k]=true
    for(const k of ['tribe','cry','rattle','aura','token']){
      if(val(k)&&!field(k).closest('[hidden]'))Object.assign(rules,{[k]:val(k)})
    }
    for(const k of ['armor','spellPower','cryValue','rattleValue','count','auraValue','auraHealth']){
      if(!field(k).closest('[hidden]')&&field(k).valueAsNumber)Object.assign(rules,{[k]:field(k).valueAsNumber})
    }
    return rules
  }
  function change(e:Event){
    const input=e.target as HTMLInputElement
    if(extra.contains(input)){
      if(extra.querySelector(':invalid')){
        el('feedback').textContent='Допустимое значение от 1 до 99'
        el('tryCard').setAttribute('disabled','')
      }
      return
    }
    if(input.id==='kw-charge'&&input.checked)field('kw-rush').checked=false
    if(input.id==='kw-rush'&&input.checked)field('kw-charge').checked=false
    if(input.id==='spell')field('damage').value=String(spellDamage(val('spell') as keyof typeof samples,0))
    visible()
    const invalid=Array.from(panel.querySelectorAll<HTMLInputElement>('input[type=number]'))
      .find(n=>!n.closest('[hidden]')&&!n.validity.valid)
    if(invalid){
      el('feedback').textContent='Допустимое значение от '+invalid.min+' до '+invalid.max
      el('tryCard').setAttribute('disabled','')
      return
    }
    commit(read())
  }
  panel.oninput=change
  el('restoreRules').onclick=()=>commit()
  return (card:Card,edits:Edits)=>{
    extra.hidden=!card.recipe
    el('restoreRules').hidden=!!card.recipe
    extra.replaceChildren()
    if(card.recipe){
      el('spellFields').hidden=el('unitFields').hidden=true
      recipeFields(extra,card.recipe,recipe=>commit(undefined,recipe))
      return
    }
    const rules=toRules(card)
    spell=card.kind==='spell'
    token=!!card.token
    pick('token',Object.fromEntries(tokens.map(id=>[id,editedCard(id,edits).name])),'')
    pick('rattle',token?{hero:rattles.hero,random:rattles.random}:rattles)
    for(const k of flags)field('kw-'+k).checked=!!rules[k]
    for(const k of ['tribe','cry','rattle','aura','spell','token'] as const)
      field(k).value=rules[k]??(k==='token'?tokens[0]:'')
    for(const k of ['armor','spellPower','cryValue','rattleValue','count','auraValue','auraHealth','damage'] as const)
      field(k).value=String(rules[k]??(k==='armor'||k==='spellPower'?0:1))
    visible()
  }
}
