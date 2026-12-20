import {loadArchive,title} from '../ai/archive.ts'
import type {DuelDeck} from '../release/duelDecks.ts'
import {adjustment} from '../ai/model.ts'
export function modelPicker(lobby:HTMLElement){
  let choose=(deck:DuelDeck)=>adjustment(null,deck)
  void loadArchive().then(state=>{
    if(!state.models.length)return
    const select=document.createElement('select')
    select.setAttribute('aria-label','Модель ИИ')
    select.add(new Option(title(),''))
    for(const e of state.models)select.add(new Option(title(e),e.id))
    const label=lobby.querySelectorAll('.players span')[1]
    label.replaceChildren(select)
    choose=deck=>adjustment(state.models.find(e=>e.id===select.value)?.model??null,deck)
  }).catch(()=>{/* Local training data is optional. */})
  return (deck:DuelDeck)=>choose(deck)
}
