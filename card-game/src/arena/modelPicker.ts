import {loadArchive,title} from '../ai/archive.ts'
import type {DuelDeck} from '../release/duelDecks.ts'
import {adjustment} from '../ai/model.ts'
export async function modelPicker(lobby:HTMLElement){
  const state=await loadArchive().catch(()=>null)
  if(!state?.models.length)return (deck:DuelDeck)=>adjustment(null,deck)
  const select=document.createElement('select')
  select.setAttribute('aria-label','Модель ИИ')
  select.add(new Option(title(),''))
  for(const e of state.models)select.add(new Option(title(e),e.id))
  const label=lobby.querySelectorAll('.players span')[1]
  label.replaceChildren(select)
  return (deck:DuelDeck)=>adjustment(state.models.find(e=>e.id===select.value)?.model??null,deck)
}
