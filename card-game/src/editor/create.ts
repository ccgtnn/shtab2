import {cards,prototypeFor} from './release.ts'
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
  const presets=new Map<string,Edit>()
  const labels:Record<string,string>={ 'VB2-011':'Броня за полученный урон','VB2-092':'Лечение по числу врагов',
    'VB2-021':'Заморозка или урон','VB2-041':'Урон любой цели · молния','VB2-042':'Урон любой цели · огонь' }
  for(const c of cards){
    if(!labels[c.id])continue
    const patch=prototypeFor(c)
    if(patch?.recipe)presets.set(c.id,patch)
  }
  function sync(){
    effect.replaceChildren()
    if(kind.value==='spell'){
      for(const [id,c] of Object.entries(definitions))if(c.kind==='spell')effect.add(new Option(c.name,id))
    }else effect.add(new Option('Стандартный конструктор','blank'))
    effect.add(new Option('Собрать из блоков','blocks'))
    for(const [key,preset] of presets)if((preset.template==='blank')===(kind.value==='creature'))
      effect.add(new Option(labels[key],key))
    name.placeholder=kind.value==='spell'?'Новое заклинание':'Новое существо'
  }
  kind.onchange=sync
  el('newCard').onclick=()=>{form.reset();sync();dialog.showModal();name.focus()}
  el('cancelCreate').onclick=()=>dialog.close()
  form.onsubmit=e=>{
    e.preventDefault()
    const title=name.value.trim()||name.placeholder
    const preset=presets.get(effect.value)
    dialog.close()
    if(effect.value==='blocks'){
      const spell=kind.value==='spell'
      insert({name:title,template:spell?'spark':'blank',recipe:{version:2,keywords:[],effects:[spell?
        {when:'play',steps:[{action:'damage',target:'chosenUnit',amount:3}]}:
        {when:'enter',steps:[{action:'armor',target:'ownHero',amount:2}]}]}})
      el('abilityTab').click()
    }else if(preset)insert({name:title,template:preset.template,recipe:structuredClone(preset.recipe),school:preset.school})
    else insert({template:effect.value as Builtin|'blank',name:title})
  }
}
