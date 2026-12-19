import {deckBuilder} from './deckBuilder.ts'
import {duelDeck} from './catalog.ts'
import {releaseDecks,type DuelDeck} from '../release/duelDecks.ts'
import type {Match} from './match.ts'

export type Pair={decks:[DuelDeck,DuelDeck],code:string}
const key='voidbreakers.duel.presets.1'

export function deckPicker(panel:HTMLElement,match:Match,start:(selection:Pair)=>void){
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
    for(const i of [0,1]){
      const deck=selected(i)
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
  deckBuilder(match.library,presets,custom=>{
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
  })
  code.oninput=()=>{code.value=code.value.replace(/\D/g,'').slice(0,9)}
  button.onclick=()=>{
    const decks:Pair['decks']=[selected(0),selected(1)]
    try{localStorage.setItem(key,JSON.stringify(decks.map(d=>d.id)))}catch{}
    start({decks,code:code.value})
  }
}
