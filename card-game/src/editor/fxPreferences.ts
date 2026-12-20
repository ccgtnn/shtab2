import {readDefaults,settingsKey} from '../workshop/fxDefaults.ts'
import {deckModes,timings,withDefaults,type Defaults,type Timing} from '../domain/fxSettings.ts'
import {entrancePlan} from '../animation/cardSummon.ts'
import type {Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'

export function fxPreferences(el:(id:string)=>HTMLElement,commit:(edit:Edit)=>void,refresh:()=>void){
  const scope=el('fxScope') as HTMLSelectElement
  const deck=el('deckMode') as HTMLSelectElement
  const reset=el('fxReset') as HTMLButtonElement
  const sliders=el('fxTiming')
  let defaults=readDefaults(),raw:Defaults={},shared=false
  function change(patch:Defaults){
    if(!shared){commit(patch);return}
    const next={...defaults,...patch}
    try{
      localStorage.setItem(settingsKey,JSON.stringify(next))
      defaults=next
    }catch{
      el('fxScopeNote').textContent='Не удалось сохранить. Проверь доступ к хранилищу браузера.'
      return
    }
    refresh()
  }
  function motion(key:Timing|'deckMode',value?:number|string){
    const next={...raw.motion,[key]:value}
    if(value===undefined)delete next[key]
    change({motion:Object.keys(next).length?next:undefined})
  }
  scope.onchange=()=>{shared=scope.value==='all';refresh()}
  deck.onchange=()=>motion('deckMode',deck.value||undefined)
  function show(card:Card,event:string){
    raw=shared?defaults:card.profile??{}
    const active=withDefaults(shared?{...card,profile:undefined}:card,defaults)
    const settings=active.profile!.motion!
    const keys:Timing[]=event==='release'?['liftMs','holdMs','leaveMs']:event==='summon'?['summonMs']:event==='deck'?['deckMs']:[]
    const field=event==='release'?'cardExit':event==='deck'?undefined:event as 'placement'|'reactionFx'|'summon'|'deathFx'|'playFx'
    const custom=!!(field&&raw[field])||keys.some(k=>raw.motion?.[k]!=null)||event==='deck'&&!!raw.motion?.deckMode
    el('fxScopeNote').textContent=shared?'Для всех карт без своей настройки. Сохраняется в этом браузере.':
      custom?'У карты есть свои настройки.':'Используются общие настройки.'
    reset.textContent=shared?'Сбросить сценарий':'Вернуть общие'
    reset.disabled=!custom
    reset.onclick=()=>{
      const next={...raw.motion}
      for(const key of keys)delete next[key]
      if(event==='deck')delete next.deckMode
      change({...(field?{[field]:undefined}:{}),motion:Object.keys(next).length?next:undefined})
    }
    el('deckRow').hidden=event!=='deck'
    el('burnRow').hidden=event!=='deck'
    deck.replaceChildren(new Option((shared?'Стандарт':'Общее')+' · '+deckModes[shared?'fly':defaults.motion?.deckMode??'fly'],''))
    for(const [key,name] of Object.entries(deckModes))deck.add(new Option(name,key))
    deck.value=raw.motion?.deckMode??''
    sliders.replaceChildren()
    sliders.hidden=!keys.length
    for(const k of keys){
      const [name,min,max,base]=timings[k]
      const label=document.createElement('label'),input=document.createElement('input'),value=document.createElement('span')
      input.type='range';input.id=k;input.min=String(min);input.max=String(max);input.step='10'
      input.value=String(settings[k]??(k==='summonMs'?entrancePlan(active).duration:base))
      const display=()=>value.textContent=input.value+' мс'
      display()
      input.oninput=display
      input.onchange=()=>motion(k,input.valueAsNumber)
      input.disabled=k!=='liftMs'&&event==='release'&&active.profile?.cardExit==='off'
      label.append(name,input,value);sliders.append(label)
    }
    return active
  }
  return {change,show,get raw(){return raw},get shared(){return shared},get defaults(){return defaults}}
}
