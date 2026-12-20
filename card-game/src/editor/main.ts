import {originals,library,firstPrototype,localEdits,changed} from './library.ts'
import {creatureProperties} from './creatureProperties.ts'
import {materialField} from './material.ts'
import {effectFields} from './effects.ts'
import {abilityDialog} from './abilityDialog.ts'
import {cropping} from './cropping.ts'
import {catalogView} from './catalogView.ts'
import {template} from './template.ts'
import {colors} from '../workshop/render.ts'
import {artPicker} from './artPicker.ts'
import {setActionArt} from './actionFields.ts'
import {cardArt,type CardArt} from '../workshop/cardArt.ts'
import {suite,key,loadEdits,trialUrl,encode as serialize} from '../workshop/cardStore.ts'
import {cardText} from '../arena/inspect.ts'
import {releaseView} from './releaseView.ts'
import {creation,freshId} from './create.ts'
import {identityFields} from './identity.ts'
import {identity} from '../domain/factions.ts'
import {custom,type CardId} from '../domain/catalog.ts'
import {readEdits,editedCard,baseCard,duplicate,type Edits,type Edit} from '../domain/edits.ts'
import './style.css'
import './catalog.css'
import './builder.css'

function editor(art:CardArt,initial:Edits){
  setActionArt(art)
  const root=document.createElement('dialog')
  root.id='editor'
  root.setAttribute('aria-label','Редактор карт')
  root.innerHTML=template
  const home=root.querySelector<HTMLAnchorElement>('#editorHome')!
  if(suite)home.href='?screen=menu'
  else if(location.protocol==='file:'){
    if(location.pathname.endsWith('/editor.html'))home.href='menu.html'
    else home.remove()
  }
  document.body.append(root)
  const el=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
  const field=(id:string)=>el(id) as HTMLInputElement
  let edits=library(initial)
  const params=new URLSearchParams(location.search)
  const requested=params.get('card')??''
  let current:CardId=custom(requested)&&edits[requested]?requested:firstPrototype
  const name=field('cardName'),cost=field('costCard'),attack=field('attackCard'),health=field('healthCard')
  const gold=field('goldCard')
  const note=(message:string)=>el('feedback').textContent=message
  const encode=()=>serialize(localEdits(edits),true)
  function save(){
    try{localStorage.setItem(key,encode());root.classList.remove('memoryOnly');note('Сохранено в браузере · '+Object.keys(localEdits(edits)).length+' изм.')}
    catch{root.classList.add('memoryOnly');note('Только в памяти · экспортируй JSON')}
  }
  const meta=identityFields(el,auto=>update(auto?{color:undefined}:{}))
  const catalog=catalogView(root,art,el,id=>{current=id;show()},()=>fx.stop())
  function list(){catalog.show(current,edits)}
  const showProperties=creatureProperties(el,()=>editedCard(current,edits),update)
  const showMaterial=materialField(el,update)
  const fx=effectFields(art,el,update)
  const editAbilities=abilityDialog(art,el,update)
  el('abilityTab').onclick=()=>{
    tab('base')
    editAbilities(current,edits)
  }
  const tabs=['base','fx']
  function tab(active:string){
    for(const name of tabs){
      el(name+'Fields').hidden=name!==active
      el(name+'Tab').setAttribute('aria-pressed',String(name===active))
    }
    if(active==='fx')fx.show(editedCard(current,edits))
    else fx.stop()
    el('baseFields').parentElement!.scrollTop=0
  }
  for(const name of tabs)el(name+'Tab').onclick=()=>tab(name)
  tab('base')
  const renderPreview=cropping(art,el,update)
  function preview(){
    const card=editedCard(current,edits)
    meta.paint(card)
    showMaterial(card)
    showProperties(card)
    const legend=card.rarity==='legendary'
    gold.checked=legend||!!card.profile?.gold
    gold.disabled=legend
    el('deleteCard').hidden=!custom(current)||!!originals[current]
    el('autoTint').setAttribute('aria-pressed',String(!edits[current]?.color))
    el('identity').textContent=current
    el('identity').title=edits[current]?.releaseId?'Источник · '+edits[current]!.releaseId:'Скопировать ID карты'
    if(!el('fxFields').hidden)fx.show(card)
    renderPreview(card)
    el('rules').textContent=cardText(card)
    el('restoreCard').toggleAttribute('disabled',!changed(current,edits)||!originals[current]&&custom(current)&&Object.keys(edits[current]!).length===1)
    el('tryCard').textContent=card.token?'Проверить через хрип':'Проверить в бою'
    renderArt(edits,current)
    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-color]'))b.setAttribute('aria-pressed',String(b.dataset.color===edits[current]?.color))
  }
  function show(){
    const card=editedCard(current,edits)
    name.value=card.name
    cost.value=String(card.cost)
    meta.show(card)
    for(const input of [attack,health]){
      input.disabled=card.kind==='spell'
      input.parentElement!.hidden=input.disabled
    }
    health.parentElement!.firstChild!.textContent=card.kind==='weapon'?'Прочность':'Здоровье'
    if(card.kind!=='spell'){
      attack.value=String(card.attack)
      health.value=String(card.kind==='weapon'?card.durability:card.health)
    }
    el('tryCard').removeAttribute('disabled')
    note('Проверка начнёт новый бой с выбранной картой')
    list();preview()
  }
  function update(extra:Edit={}){
    const base=baseCard(current,edits)
    const patch:Edit={...edits[current],name:name.value.trim(),cost:cost.valueAsNumber,...meta.read(),...extra}
    if(base.kind==='weapon')Object.assign(patch,{attack:attack.valueAsNumber,durability:health.valueAsNumber})
    if(base.kind==='creature')Object.assign(patch,{attack:attack.valueAsNumber,health:health.valueAsNumber})
    if(!gold.disabled)patch.gold=gold.checked
    const defaults={...base,...identity(current,base.kind==='creature'&&!!base.legend,{}),gold:!!base.profile?.gold}
    const changed=patch.faction!==defaults.faction
    for(const k of Object.keys(patch) as (keyof Edit)[]){
      if(changed&&(k==='faction'||k==='archetype'))continue
      if(patch[k]===undefined||k!=='art'&&patch[k]===Reflect.get(defaults,k))delete patch[k]
    }
    try{
      const next:Edits={...edits,[current]:patch}
      readEdits(serialize(localEdits(next)))
      if(!Object.keys(patch).length)delete next[current]
      edits=next
    }catch{
      note('Проверь название, ману (0–10), атаку (0–99) и здоровье или прочность (1–99)')
      el('tryCard').setAttribute('disabled','')
      return false
    }
    el('tryCard').removeAttribute('disabled')
    save();list();preview()
    return true
  }
  for(const input of [name,cost,attack,health,gold])input.oninput=()=>update()
  const renderArt=artPicker(art,el,id=>update({art:id,crop:undefined,portrait:undefined}))
  for(const color of Object.keys(colors) as (keyof typeof colors)[]){
    const b=document.createElement('button')
    b.dataset.color=color
    b.title=color
    b.setAttribute('aria-label',color)
    b.style.background=colors[color]
    b.onclick=()=>update({color})
    el('tints').append(b)
  }
  el('autoTint').onclick=()=>update({color:undefined})
  function select(id:CardId){
    current=id
    catalog.reset()
    show();save()
    el('entries').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
    el('baseTab').click()
  }
  function insert(patch:Edit){
    const id=freshId(edits)
    edits[id]=patch
    select(id)
    const created=editedCard(id,edits)
    note('Создана «'+created.name+'» · '+el('feedback').textContent)
    el('abilityTab').focus({preventScroll:true})
    el('editTabs').scrollIntoView({block:matchMedia('(max-width:720px)').matches?'start':'nearest'})
  }
  const newSilence=creation(el,insert)
  releaseView(el,insert)
  el('duplicate').onclick=()=>insert(duplicate(current,edits))
  el('deleteCard').onclick=()=>{
    if(!custom(current)||originals[current]||!confirm('Удалить «'+editedCard(current,edits).name+'» и освободить арт?'))return
    delete edits[current]
    select(firstPrototype)
  }
  el('restoreCard').onclick=()=>{
    if(originals[current])edits[current]=originals[current]
    else if(custom(current))edits[current]={template:edits[current]!.template}
    else delete edits[current]
    show();save()
  }
  el('identity').onclick=async()=>{
    const id=current
    try{await navigator.clipboard.writeText(id);note('ID скопирован · '+id)}
    catch{
      const range=document.createRange()
      range.selectNodeContents(el('identity'))
      const selection=window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      note('ID выделен · скопируй его')
    }
  }
  el('tryCard').onclick=()=>{
    window.open(trialUrl(current,localEdits(edits,current)),'_blank','noopener')
    note(!suite&&location.protocol==='file:'?'Для проверки оба HTML должны лежать рядом':'Бой открывается в новой вкладке')
  }
  el('exportEdits').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([encode()],{type:'application/json'}))
    link.download='VoidBreakers.cards.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  const file=field('jsonFile')
  el('importEdits').onclick=()=>file.click()
  file.onchange=async()=>{
    const input=file.files?.[0]
    file.value=''
    if(!input)return
    try{
      if(input.size>100000)throw Error()
      const next=readEdits(await input.text())
      if(Object.keys(next).length&&!Object.keys(next).some(custom)){
        note('В файле нет карт выпуска или авторских карт. Правки сохранены.')
        return
      }
      if(Object.keys(localEdits(edits)).length&&!confirm('Заменить все локальные правки данными из файла?'))return
      edits=library(next)
      select(custom(current)&&edits[current]?current:firstPrototype)
    }catch(error){note(error instanceof Error&&error.message.startsWith('Арт ')?error.message:'Ошибка JSON · правки не заменены')}
  }
  root.oncancel=e=>e.preventDefault()
  root.showModal()
  show()
  el('entries').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  if(params.get('create')==='silence')return newSilence()
  const panel=params.get('panel')
  if(current===requested&&(panel==='death'||panel==='placement'||panel==='reaction')&&editedCard(current,edits).kind==='creature'){
    tab('fx')
    const event=el('fxEvent') as HTMLSelectElement
    event.value=panel==='placement'?'placement':panel==='reaction'?'reactionFx':'deathFx'
    if(!event.value)event.selectedIndex=0
    event.dispatchEvent(new Event('change'))
    if(matchMedia('(max-width:720px)').matches)requestAnimationFrame(()=>event.scrollIntoView({block:'start'}))
  }
  if(current===requested&&params.get('panel')==='animation'){
    el('abilityTab').click()
    const panel=el('recipeFields')
    const page=panel.querySelector('article:not([hidden])')??panel
    const box=page.querySelector<HTMLDetailsElement>('.actionFx')??panel.querySelector<HTMLDetailsElement>('.actionFx')
    if(box){
      const section=box.closest('article')
      if(section?.hidden)panel.querySelector<HTMLButtonElement>('button[data-page="'+section.dataset.page+'"]')?.click()
      for(let node:HTMLElement|null=box;node;node=node.parentElement){
        if(node instanceof HTMLDetailsElement)node.open=true
      }
      requestAnimationFrame(()=>box.scrollIntoView({block:'center'}))
    }
  }
}
cardArt().then(art=>{
  editor(art,loadEdits())
  document.getElementById('loading')!.remove()
}).catch(error=>{document.getElementById('loading')!.textContent='Ошибка загрузки · '+error.message})
