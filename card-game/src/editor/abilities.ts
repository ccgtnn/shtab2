import {editableRecipe} from '../domain/effects/legacy.ts'
import {custom} from '../domain/catalog.ts'
import {actionFields} from './actionFields.ts'
import type {Decorated} from '../domain/actionFx.ts'
import {recipeFields} from './recipeFields.ts'
import type {Card} from '../domain/cards.ts'
import {auras,auraTargets,hasAuraTarget,cries,keywords,rattles,tokens,toRules,type Rules} from '../domain/abilityBuilder.ts'
import {samples,spellDamage} from '../domain/spellCards.ts'
import {editedCard,type Edits} from '../domain/edits.ts'

type El=(id:string)=>HTMLElement
const flags=Object.keys(keywords) as (keyof typeof keywords)[]
const options=(items:Record<string,string>)=>Object.entries(items).map(([id,title])=>new Option(title,id))
export function abilityFields(el:El,commit:(rules?:Rules,recipe?:Card['recipe'],unchanged?:boolean)=>void){
  const extra=el('recipeFields')
  const panel=el('abilityFields')
  const field=(id:string)=>el(id) as HTMLInputElement
  const val=(id:string)=>field(id).value
  const pick=(id:string,items:Record<string,string>,none='Нет')=>{
    const select=el(id) as HTMLSelectElement
    select.replaceChildren(...(none?[new Option(none,'')]:[]),...options(items))
  }
  let properties:Rules={}
  pick('cry',cries)
  pick('rattle',rattles)
  pick('aura',auras)
  pick('auraTarget',auraTargets,'')
  pick('spell',{spark:'Искра',bolt:'Удар молнии',fireball:'Огненный удар',chain:'Цепной разряд',
    judgment:'Удар с неба',tempest:'Урон всему ряду',meteor:'Падающий камень',silence:'Немота и урон'},'')
  for(const k of flags){
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox'
    input.id='kw-'+k
    label.append(input,keywords[k])
    el('keywords').append(label)
  }
  let spell=false,token=false
  let silence:Decorated={}
  function spellAnimation(){
    extra.replaceChildren()
    extra.hidden=!spell||val('spell')!=='silence'
    if(!extra.hidden)actionFields(extra,silence,'silence',()=>{
      if(field('damage').validity.valid)commit(read())
    })
  }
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
    field('auraTarget').parentElement!.hidden=!hasAuraTarget(aura)
    label('auraValue',!aura||aura==='beastCharge'?'':aura==='discount'?'Скидка':aura==='tax'?'Доплата':'Бонус атаки')
    label('auraHealth',aura==='void'?'Бонус здоровья':'')
  }
  function read():Rules{
    if(spell)return {spell:val('spell') as Rules['spell'],damage:field('damage').valueAsNumber,...(val('spell')==='silence'?silence:{})}
    const rules:Rules={...properties}
    for(const k of flags)if(field('kw-'+k).checked)rules[k]=true
    for(const k of ['cry','rattle','aura','auraTarget','token']){
      if(val(k)&&!field(k).closest('[hidden]'))Object.assign(rules,{[k]:val(k)})
    }
    for(const k of ['cryValue','rattleValue','count','auraValue','auraHealth']){
      if(!field(k).closest('[hidden]')&&field(k).valueAsNumber)Object.assign(rules,{[k]:field(k).valueAsNumber})
    }
    return rules
  }
  function change(e:Event){
    const input=e.target as HTMLInputElement
    if(extra.contains(input)){
      if(extra.querySelector(':invalid')){
        el('abilityStatus').textContent=input.type==='text'?'Введите название токена':'Допустимое значение от '+input.min+' до '+input.max
        el('applyAbility').setAttribute('disabled','')
      }
      return
    }
    if(input.id==='kw-charge'&&input.checked)field('kw-rush').checked=false
    if(input.id==='kw-rush'&&input.checked)field('kw-charge').checked=false
    if(input.id==='spell'){
      field('damage').value=String(spellDamage(val('spell') as keyof typeof samples,0))
      spellAnimation()
    }
    visible()
    const invalid=Array.from(panel.querySelectorAll<HTMLInputElement>('input[type=number]'))
      .find(n=>!n.closest('[hidden]')&&!n.validity.valid)
    if(invalid){
      el('abilityStatus').textContent='Допустимое значение от '+invalid.min+' до '+invalid.max
      el('applyAbility').setAttribute('disabled','')
      return
    }
    if(!spell)el('traits').querySelector('summary')!.textContent='Ключевые слова · '+flags.filter(k=>field('kw-'+k).checked).length
    commit(read())
  }
  panel.oninput=change
  el('restoreRules').onclick=()=>commit()
  return (card:Card,edits:Edits)=>{
    const blank=card.cardId&&custom(card.cardId)&&edits[card.cardId]?.template==='blank'
    const recipe=card.recipe??(card.kind==='weapon'?{version:3 as const,effects:[],keywords:[],auras:[]}:blank?editableRecipe(toRules(card)):undefined)
    extra.hidden=!recipe
    el('restoreRules').hidden=!!recipe
    extra.replaceChildren()
    if(recipe){
      el('spellFields').hidden=el('unitFields').hidden=true
      recipeFields(extra,recipe,(next,unchanged)=>commit(undefined,next,unchanged),card.kind==='weapon')
      return
    }
    const rules=toRules(card)
    properties={}
    for(const key of ['armor','spellPower','tribe'] as const)
      if(rules[key])Object.assign(properties,{[key]:rules[key]})
    spell=card.kind==='spell'
    token=!!card.token
    pick('token',Object.fromEntries(tokens.map(id=>{
      const unit=editedCard(id,edits)
      return [id,unit.kind==='creature'?'Токен '+unit.attack+'/'+unit.health+(unit.abilities?.taunt?' · Провокация':''):'Токен']
    })), '')
    pick('rattle',token?{hero:rattles.hero,random:rattles.random}:rattles)
    el('traits').querySelector('summary')!.textContent='Ключевые слова · '+flags.filter(k=>rules[k]).length
    for(const k of flags)field('kw-'+k).checked=!!rules[k]
    field('auraTarget').value=rules.auraTarget??'beast'
    for(const k of ['cry','rattle','aura','spell','token'] as const)
      field(k).value=rules[k]??(k==='token'?tokens[0]:'')
    for(const k of ['cryValue','rattleValue','count','auraValue','auraHealth','damage'] as const)
      field(k).value=String(rules[k]??1)
    silence=rules.fx?{fx:rules.fx}:{}
    spellAnimation()
    visible()
  }
}
