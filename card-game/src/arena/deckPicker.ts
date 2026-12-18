import {description,powerFor} from './heroPower.ts'
import {archetypes,factions,type Archetype} from '../domain/factions.ts'
import type {Card} from '../domain/cards.ts'
import {eligible,homes,releasePool,size,starter,validDeck,type Lineup} from '../release/decks.ts'
import {cardText} from './inspect.ts'

export type Pair=[Lineup,Lineup]
export function deckPicker(library:readonly Card[],start:(pair:Pair)=>void){
  const pool=releasePool(library)
  const dialog=document.querySelector<HTMLDialogElement>('#decks')!
  const launch=dialog.querySelector<HTMLButtonElement>('#beginDuel')!
  const fields=dialog.querySelectorAll('fieldset')
  function player(seat:number){
    const root=fields[seat]
    const [faction,path]=Array.from(root.querySelectorAll('select'))
    const summary=root.querySelector('summary')!
    const list=root.querySelector('div')!
    const hint=document.createElement('p')
    root.querySelector('details')!.before(hint)
    let home=homes[seat]
    let selected=new Set<Card>()
    for(const id of homes)faction.add(new Option(factions[id].name,id))
    faction.value=home
    function options(){
      home=homes[faction.selectedIndex]
      const power=powerFor(home)
      hint.textContent=power?description(power)+' · раз в ход':''
      path.replaceChildren(...factions[home].paths.map(id=>new Option(archetypes[id],id)))
    }
    function refresh(){
      summary.textContent='Состав · '+selected.size+' / '+size
      for(const input of Array.from(list.querySelectorAll('input')))input.disabled=!input.checked&&selected.size>=size
      update()
    }
    function reset(){
      selected=new Set(starter(pool,home,path.value as Archetype))
      list.replaceChildren()
      for(const card of eligible(pool,home)){
        const label=document.createElement('label'),box=document.createElement('input')
        box.type='checkbox'
        box.checked=selected.has(card)
        box.onchange=()=>{
          if(box.checked)selected.add(card)
          else selected.delete(card)
          refresh()
        }
        const cost=document.createElement('b'),text=document.createElement('div'),name=document.createElement('strong')
        cost.textContent=String(card.cost)
        const stats=card.kind==='spell'?'':card.attack+'/'+(card.kind==='weapon'?card.durability:card.health)
        name.textContent=[card.name,stats].filter(Boolean).join(' · ')
        const group=card.faction==='neutral'?'Нейтральная':archetypes[card.archetype??'shared']
        text.append(name,[group,cardText(card,true)].filter(Boolean).join(' · '))
        label.append(box,cost,text)
        list.append(label)
      }
      list.scrollTop=0
      refresh()
    }
    faction.onchange=()=>{options();reset()}
    path.onchange=reset
    root.querySelector('button')!.onclick=reset
    options()
    return {reset,read:():Lineup=>({home,cards:[...selected]})}
  }
  const players=[player(0),player(1)]
  function update(){
    const pair:Pair=[players[0].read(),players[1].read()]
    launch.disabled=pair.some(p=>!validDeck(pool,p.home,p.cards))
    launch.textContent=launch.disabled?'Нужно по '+size+' карт':'Начать партию'
    return pair
  }
  for(const p of players)p.reset()
  launch.onclick=()=>{
    const pair=update()
    if(launch.disabled)return
    dialog.close()
    start(pair)
  }
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close()
  return ()=>{dialog.showModal();dialog.scrollTop=0}
}
