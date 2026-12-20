import {cards,prototypeFor} from './release.ts'
import type {CardId} from '../domain/catalog.ts'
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
  const kind=el('newKind') as HTMLSelectElement
  const effect=el('newEffect') as HTMLSelectElement
  const name=el('newName') as HTMLInputElement
  const presets=new Map<string,Edit>()
  const labels:Record<string,string>={ 'VB2-011':'Броня за полученный урон','VB2-092':'Лечение по числу врагов',
    'VB2-009':'Броня по числу существ','VB2-010':'Броня → урон → добор','VB2-045':'Лечение и добор',
    'VB2-049':'Рост от базового здоровья','VB2-051':'Удвоение здоровья','VB2-064':'Урон и лечение выживших',
    'VB2-002':'Урон по раненой цели','VB2-043':'Урон по замороженной цели',
    'VB2-021':'Заморозка или урон','VB2-041':'Урон любой цели · молния','VB2-042':'Урон любой цели · огонь' }
  for(const c of cards){
    if(!labels[c.id])continue
    const patch=prototypeFor(c)
    if(patch?.recipe)presets.set(c.id,patch)
  }
  function sync(){
    effect.replaceChildren()
    effect.add(new Option('Конструктор способностей','blocks'))
    if(kind.value==='spell')effect.add(new Option('Немота и урон','silence'))
    if(kind.value==='weapon'){name.placeholder='Новое оружие';return}
    for(const [key,preset] of presets)if((preset.template==='blank')===(kind.value==='creature'))
      effect.add(new Option(labels[key],key))
    name.placeholder=kind.value==='spell'?'Новое заклинание':'Новое существо'
  }
  kind.onchange=sync
  function open(silence=false){
    name.value=''
    kind.value=silence?'spell':'creature'
    sync()
    if(silence)effect.value='silence'
    dialog.showModal()
    name.focus()
  }
  el('newCard').onclick=()=>open()
  el('cancelCreate').onclick=()=>dialog.close()
  // Embedded viewers may disable form submissions, even ones handled locally.
  name.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();el('confirmCreate').click()}
  }
  el('confirmCreate').onclick=()=>{
    if(!dialog.open)return
    const title=name.value.trim()||name.placeholder
    const preset=presets.get(effect.value)
    dialog.close()
    if(kind.value==='weapon'){
      insert({name:title,template:'weapon',recipe:{version:3,keywords:[],effects:[],auras:[]}})
    }else if(effect.value==='silence'){
      insert({name:title,template:'silence'})
    }else if(effect.value==='blocks'){
      const spell=kind.value==='spell'
      insert({name:title,template:spell?'spark':'blank',recipe:spell?
        {version:2,keywords:[],effects:[{when:'play',steps:[{action:'damage',target:'chosenUnit',amount:3}]}]}:
        {version:3,keywords:[],effects:[],auras:[]}})
    }else if(preset)insert({name:title,template:preset.template,recipe:structuredClone(preset.recipe),school:preset.school})
  }
  return ()=>open(true)
}
