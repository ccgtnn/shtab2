import {champion} from '../ai/champions.ts'
import {loadArchive,title} from '../ai/archive.ts'
import {adjustment} from '../ai/model.ts'

export async function modelPicker(lobby:HTMLElement){
  const state=await loadArchive().catch(()=>null)
  if(!state?.models.length)return
  const select=document.createElement('select')
  select.setAttribute('aria-label','Модель ИИ')
  const label=lobby.querySelectorAll('.players span')[1] as HTMLElement
  label.style.width='100%'
  label.replaceChildren(select)
  return {
    display(path:string){
      const previous=select.value
      select.replaceChildren(new Option(title(),''))
      const best=champion(state,path)
      if(state.models.some(e=>e.model.path===path))select.add(new Option(best?'Авто · чемпион П'+best.model.generation:'Авто · тактик','auto'))
      for(const e of state.models.slice().reverse()){
        if(!e.model.path||e.model.path===path)select.add(new Option(title(e),e.id))
      }
      select.value=previous
      if(select.selectedIndex<0)select.selectedIndex=0
    },
    choose(path:string){
      const entry=select.value==='auto'?champion(state,path):state.models.find(e=>e.id===select.value)
      return adjustment(entry?.model??null,path)
    }
  }
}
