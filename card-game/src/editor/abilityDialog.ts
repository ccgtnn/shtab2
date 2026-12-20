import {abilityFields} from './abilities.ts'
import {editedCard,type Edit,type Edits} from '../domain/edits.ts'
import type {CardId} from '../domain/catalog.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {cardText} from '../arena/inspect.ts'
import './abilityDialog.css'

export function abilityDialog(art:CardArt,el:(id:string)=>HTMLElement,apply:(patch:Edit)=>boolean){
  const dialog=el('abilityDialog') as HTMLDialogElement
  const confirm=el('applyAbility') as HTMLButtonElement
  const status=el('abilityStatus')
  let revision=0
  let draft:Edit|undefined
  let id:CardId,source:Edits
  const fill=abilityFields(el,(rules,recipe,unchanged)=>{
    draft=unchanged?undefined:{rules,recipe}
    const card=paint()
    if(!rules&&!recipe)fill(card,source)
  })
  function paint(){
    const card=editedCard(id,draft?{...source,[id]:{...source[id],...draft}}:source)
    el('abilitySummary').textContent=cardText(card)||'У этой карты пока нет способностей.'
    const target=el('abilityFace'),image=art.thumbnail(card.art)
    const pending=++revision
    const render=()=>{if(pending===revision)target.replaceChildren(art.surfaceFor(card).preview())}
    if(image.complete&&image.naturalWidth)render()
    else{
      target.replaceChildren()
      image.decode().then(render,()=>{
        if(pending===revision)target.textContent='Не удалось загрузить арт'
      })
    }
    confirm.disabled=false
    status.textContent=draft?'Изменения не применены':''
    return card
  }
  el('closeAbility').onclick=el('cancelAbility').onclick=()=>dialog.close()
  confirm.onclick=()=>{
    if(draft&&!apply(draft)){
      status.textContent=el('feedback').textContent
      return
    }
    dialog.close()
  }
  dialog.onclose=()=>{
    if(dialog.open)return
    revision++
    draft=undefined
    el('abilityFace').replaceChildren()
  }
  return (current:CardId,edits:Edits)=>{
    id=current
    source=edits
    draft=undefined
    const card=paint()
    el('abilityName').textContent=card.name
    fill(card,edits)
    dialog.showModal()
    el('abilityFields').scrollTop=0
  }
}
