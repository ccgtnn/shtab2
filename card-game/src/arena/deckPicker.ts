import {playable,readDecks} from '../shared/deckStore.ts'
import {parseDecks} from '../domain/deckBuilder.ts'
import {duelDeck} from './catalog.ts'
import {releaseDecks,type DuelDeck} from '../release/duelDecks.ts'
import type {Match} from './match.ts'

export type Pair={decks:[DuelDeck,DuelDeck],code:string}
const key='voidbreakers.duel.presets.1'

export function deckPicker(panel:HTMLElement,match:Match,start:(selection:Pair)=>void,display?:(seat:0|1,deck:DuelDeck)=>void){
  const presets=releaseDecks(match.library)
  const defaults:DuelDeck[]=[...presets,{id:'classic',name:'Классика · исходная колода',cards:duelDeck(match.deck)}]
  let options=defaults
  const selects=[1,2].map(n=>panel.querySelector<HTMLSelectElement>('#deck'+n)!)
  const code=panel.querySelector<HTMLInputElement>('#dealCode')!
  const rosters=panel.querySelector<HTMLElement>('#rosters')!
  const button=panel.querySelector<HTMLButtonElement>('#duel')!
  let ids=['mammoths','ice']
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'null')
    if(Array.isArray(saved)&&saved.length===2)ids=saved
  }catch{}
  function selected(i:number){return options.find(d=>d.id===selects[i].value)!}
  function show(){
    rosters.replaceChildren()
    for(const i of [0,1] as const){
      const deck=selected(i)
      display?.(i,deck)
      const title=document.createElement('strong')
      title.textContent=(i+1)+' · '+deck.name+' · '+deck.cards.length
      rosters.append(title)
      for(const card of [...new Set(deck.cards)].sort((a,b)=>a.cost-b.cost)){
        const row=document.createElement('div')
        const count=deck.cards.filter(c=>c===card).length
        row.textContent=card.cost+'　'+card.name+(count>1?' ×'+count:'')
        rosters.append(row)
      }
    }
  }
  const files=new Map<string,DuelDeck>()
  const status=panel.querySelector<HTMLElement>('#fileStatus')!
  function refresh(){
    let custom:DuelDeck[]=[]
    try{custom=playable(readDecks().decks,match.library)}
    catch{status.textContent='Не удалось прочитать сохранённые колоды'}
    custom.push(...files.values())
    const current=selects.map((s,i)=>s.value||ids[i])
    options=[...custom,...defaults]
    selects.forEach((select,i)=>{
      select.replaceChildren()
      const groups=new Map<string,HTMLOptGroupElement>()
      for(const deck of options){
        const available=deck.cards.length===30
        const [faction,path]=deck.id.startsWith('custom-')?['Мои колоды',deck.name]:deck.name.split(' · ')
        let group=groups.get(faction)
        if(!group){
          group=document.createElement('optgroup')
          group.label=faction
          groups.set(faction,group)
          select.append(group)
        }
        const option=new Option((deck.faction?path:faction)+(available?'':' · неполная'),deck.id)
        option.disabled=!available
        group.append(option)
      }
      const found=options.find(d=>d.id===current[i]&&d.cards.length===30)
      select.value=found?.id??'classic'
      select.onchange=show
    })
    show()
  }
  refresh()
  window.addEventListener('storage',refresh)
  window.addEventListener('pageshow',refresh)
  if(location.protocol==='file:'){
    panel.querySelector<HTMLElement>('#fileChoice')!.hidden=false
    const input=panel.querySelector<HTMLInputElement>('#readyFile')!
    input.onchange=async()=>{
      const file=input.files?.[0]
      input.value=''
      if(!file)return
      try{
        if(file.size>65536)throw Error()
        const lists=parseDecks(await file.text())
        const [deck]=playable(lists,match.library)
        if(lists.length!==1||!deck||!presets.some(p=>p.faction===deck.faction))throw Error()
        const id='custom-file-'+files.size
        files.set(id,{...deck,id,name:deck.name+' · файл '+(files.size+1)})
        refresh()
        status.textContent='Выберите «'+files.get(id)!.name+'» у нужного игрока'
      }catch{status.textContent='Нужен JSON готовой колоды из 30 доступных карт'}
    }
  }
  code.oninput=()=>{code.value=code.value.replace(/\D/g,'').slice(0,9)}
  button.onclick=()=>{
    const decks:Pair['decks']=[selected(0),selected(1)]
    try{localStorage.setItem(key,JSON.stringify(decks.map(d=>d.id)))}catch{}
    start({decks,code:code.value})
  }
}
