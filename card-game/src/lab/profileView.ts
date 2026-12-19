import {channels} from '../ai/roles.ts'
import {examples} from '../ai/profile.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {readDecks} from '../shared/deckStore.ts'
import {roster,standard,type Local} from './roster.ts'
import {pairing} from './schedule.ts'

const measures={pressure:'Напор',control:'Контроль',late:'Дорогие карты',draw:'Добор',combo:'Связки'} as const
const keys=Object.keys(measures) as (keyof typeof measures)[]
export function deckProfiles(panel:HTMLElement,a:HTMLSelectElement,b:HTMLSelectElement){
  const local=panel.querySelector<HTMLInputElement>('#local')!
  const info=panel.querySelector<HTMLElement>('#deckInfo')!
  let data=standard,snapshot:Local|undefined
  function refresh(){
    snapshot=undefined
    data=standard
    info.textContent=''
    if(local.checked){
      try{
        snapshot={edits:loadEdits(),lists:readDecks().decks}
        data=roster(snapshot)
        info.textContent='Учтены правки редактора. Готовых колод из браузера — '+(data.decks.length-standard.decks.length)+'.'
      }catch{
        snapshot=undefined
        local.checked=false
        info.textContent='Не удалось прочитать колоды. Выбран исходный выпуск.'
      }
    }
    for(const select of [a,b]){
      const current=select.value
      select.replaceChildren(new Option('Ротация','-1'))
      data.labels.forEach(({name},i)=>select.add(new Option(name,String(i))))
      if(current&&Number(current)<data.decks.length)select.value=current
    }
  }
  function show(){
    const seed=Number(panel.querySelector<HTMLInputElement>('#seed')!.value)
    const pair=pairing(0,Math.max(1,Math.floor(seed||1)),Number(a.value),Number(b.value),data.decks.length)
    const list=panel.querySelector<HTMLElement>('#profiles')!
    list.replaceChildren()
    for(const i of [pair.first,pair.second]){
      const block=document.createElement('div'),name=document.createElement('strong')
      name.textContent=data.labels[i].name
      block.append(name)
      for(const k of keys){
        const row=document.createElement('div'),meter=document.createElement('meter')
        meter.value=data.profiles[i][k]
        row.append(measures[k],meter,String(Math.round(meter.value*data.decks[i].cards.length)))
        block.append(row)
      }
      const pairs=examples(data.decks[i].cards)
      for(const {key,from,to} of pairs){
        const note=document.createElement('small')
        note.textContent=channels[key]+' · '+from.name+' + '+to.name
        block.append(note)
      }
      if(!pairs.length)block.append('Нет распознанных связок')
      list.append(block)
    }
    return {pair,labels:data.labels}
  }
  refresh()
  if(location.hash==='#analysis')panel.querySelector<HTMLDetailsElement>('#analysis')!.open=true
  local.onchange=()=>{refresh();panel.dispatchEvent(new Event('input'))}
  return {show,local:()=>snapshot}
}
