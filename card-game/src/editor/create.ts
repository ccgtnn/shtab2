import {definitions,type Builtin,type CardId} from '../domain/catalog.ts'
import type {Edit,Edits} from '../domain/edits.ts'

export function freshId(edits:Edits):CardId{
  let id:CardId
  do{
    const value=crypto.getRandomValues(new Uint32Array(1))[0]
    id=`VB-${value.toString(16).toUpperCase().padStart(8,'0')}`
  }while(edits[id])
  return id
}

export function creation(el:(id:string)=>HTMLElement,insert:(patch:Edit)=>void){
  const dialog=el('creation') as HTMLDialogElement
  const form=el('newForm') as HTMLFormElement
  const kind=el('newKind') as HTMLSelectElement
  const effect=el('newEffect') as HTMLSelectElement
  const name=el('newName') as HTMLInputElement
  for(const [id,c] of Object.entries(definitions))if(c.kind==='spell')
    effect.add(new Option(c.name,id))
  function sync(){
    effect.parentElement!.hidden=kind.value!=='spell'
    name.placeholder=kind.value==='spell'?'Новое заклинание':'Новое существо'
  }
  kind.onchange=sync
  el('newCard').onclick=()=>{form.reset();sync();dialog.showModal();name.focus()}
  el('cancelCreate').onclick=()=>dialog.close()
  form.onsubmit=e=>{
    e.preventDefault()
    const title=name.value.trim()||name.placeholder
    const template=kind.value==='spell'?effect.value as Builtin:'blank'
    dialog.close()
    insert({template,name:title})
  }
}
