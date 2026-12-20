import {deckLook,saveLook} from '../shared/deckLook.ts'
import {shelf} from './shelf.ts'
import type {Card} from '../domain/cards.ts'
import {factionNames} from '../domain/factions.ts'
import {checkDeck,copyLimit,deckSize,eligible,parseDecks,type DeckList,type Home} from '../domain/deckBuilder.ts'
import type {DuelDeck} from '../release/duelDecks.ts'

import {readDecks,saveDecks} from '../shared/deckStore.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {releaseDecks} from '../release/duelDecks.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {matchesCard} from '../workshop/cardText.ts'
import {gallery} from '../shared/gallery.ts'

const uid=()=>'custom-'+crypto.getRandomValues(new Uint32Array(4)).join('-')
const order=(a:Card,b:Card)=>a.cost-b.cost||a.name.localeCompare(b.name,'ru')

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text:string){
  const el=document.createElement(tag)
  el.textContent=text
  return el
}

export function deckBuilder(library:readonly Card[],presets:DuelDeck[],initial:string){
  const root=document.querySelector<HTMLElement>('#builder')!
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!
  const select=(id:string)=>get<HTMLSelectElement>(id)
  const saved=select('savedDeck'),home=select('home'),cost=select('costFilter')
  const type=select('typeFilter'),side=select('sideFilter')
  const name=get<HTMLInputElement>('deckName'),search=get<HTMLInputElement>('findCard')
  let selection='',lookSource=''
  const message=get('deckMessage'),catalog=get('catalogRows'),list=get('listRows')
  const pool=new Map(library.map(c=>[c.cardId,c]))
  const templates=presets.filter(d=>d.faction&&d.faction!=='neutral')
  const homes=[...new Set(templates.map(d=>d.faction as Home))]
  for(const f of homes)home.add(new Option(factionNames[f],f))
  for(let i=0;i<8;i++)cost.add(new Option(i===7?'7+':String(i),String(i)))
  let decks:DeckList[]=[],draft:DeckList,dirty=false,raw:string|null=null
  const galleryView=gallery(catalog)
  function commit(next:DeckList[]){
    try{raw=saveDecks(next,raw)}
    catch(e){
      message.textContent=e instanceof Error&&!(e instanceof DOMException)?e.message:'Ошибка сохранения. Экспортируйте колоду.'
      return false
    }
    decks=next
    return true
  }
  function page(review:boolean){
    root.toggleAttribute('data-list',review)
    get('browse').setAttribute('aria-pressed',String(!review))
    get('review').setAttribute('aria-pressed',String(review))
  }
  function render(){
    const {counts,curve,error,ready}=checkDeck(draft,library)
    const total=draft.ids.length
    get('deckCount').textContent=total+' / '+deckSize
    message.textContent=error||(ready?'Готова к бою':'До 2 копий · легендарные по одной')
    get<HTMLButtonElement>('saveDeck').disabled=!!error||!draft.name.trim()
    get('review').textContent='Состав · '+total
    const bars=get('manaCurve')
    bars.replaceChildren()
    curve.forEach((n,i)=>{
      const col=node('span',String(n)),bar=node('b','')
      bar.style.height=(n*36/Math.max(1,...curve))+'px'
      col.append(bar,i===7?'7+':String(i))
      bars.append(col)
    })
    const query=search.value.trim().toLowerCase()
    const cards=library.filter(c=>eligible(c,draft.faction)&&
      (!cost.value||Math.min(c.cost,7)===Number(cost.value))&&(!type.value||c.kind===type.value)&&
      (!side.value||(side.value==='own'?c.faction===draft.faction:c.faction==='neutral'))&&
      matchesCard(c,query)).sort(order)
    galleryView.show(cards,c=>{
      const id=c.cardId!,n=counts.get(id)??0,limit=copyLimit(c)
      const button=node('button',n+'/'+limit+(total<deckSize&&n<limit?'　＋':''))
      button.disabled=total>=deckSize||n>=limit
      button.setAttribute('aria-label','Добавить '+c.name)
      button.onclick=()=>{
        draft.ids.push(id)
        dirty=true
        render()
      }
      return button
    })
    function row(id:string){
      const c=pool.get(id),n=counts.get(id)??0
      const el=node('button',''),title=c?.name??id
      el.className='deck-row '+(c?.rarity??'')
      el.setAttribute('aria-label','Убрать '+title)
      el.append(node('b',String(c?.cost??'?')),node('span',title),node('strong','×'+n+'　−'))
      el.onclick=()=>{
        draft.ids.splice(draft.ids.lastIndexOf(id),1)
        dirty=true
        render()
      }
      return el
    }
    const ids=[...counts.keys()].sort((a,b)=>(pool.get(a)?.cost??-1)-(pool.get(b)?.cost??-1))
    list.replaceChildren(...ids.map(row))
    if(!ids.length)list.append(node('p','Выберите карты в каталоге. Нажмите на карту в составе, чтобы убрать одну копию.'))
  }
  function open(d?:DeckList,source=''){
    draft=d?{...d,ids:[...d.ids]}:{id:uid(),name:'Новая колода',faction:homes[0],ids:[]}
    dirty=false
    saved.replaceChildren(new Option('Новая колода',''))
    for(const item of decks)saved.add(new Option(item.name+' · '+item.ids.length+'/30',item.id))
    for(const t of templates)saved.add(new Option('Шаблон · '+t.name,t.id))
    const existing=decks.some(x=>x.id===draft.id)
    selection=existing?draft.id:source
    lookSource=selection
    saved.value=selection
    get<HTMLButtonElement>('deleteDeck').disabled=!existing
    name.value=draft.name
    home.value=draft.faction
    search.value=type.value=side.value=cost.value=''
    catalog.scrollTop=list.scrollTop=0
    page(false)
    render()
  }
  const discard=()=>!dirty||confirm('Закрыть без сохранения изменений?')
  {
    get<HTMLButtonElement>('saveDeck').hidden=false
    try{
      const stored=readDecks()
      raw=stored.raw;decks=stored.decks;choose(initial)
    }
    catch{
      open()
      message.textContent='Не удалось прочитать колоды. Доступен экспорт.'
      get<HTMLButtonElement>('saveDeck').hidden=true
    }
  }
  window.addEventListener('beforeunload',e=>{
    if(dirty){e.preventDefault();e.returnValue=true}
  })
  get('newDeck').onclick=()=>{if(discard())open()}
  get('browse').onclick=()=>page(false)
  get('review').onclick=()=>page(true)
  saved.onchange=()=>{
    if(!discard()){saved.value=selection;return}
    choose(saved.value)
  }
  function choose(id:string){
    if(id==='new'){
      const card=pool.get(new URLSearchParams(location.search).get('card')??'')
      const faction=card&&homes.find(f=>eligible(card,f))
      if(card?.cardId&&faction){
        open({id:uid(),name:'Новая колода',faction,ids:[card.cardId]})
        dirty=true
        return
      }
    }
    const t=templates.find(d=>d.id===id)
    if(t)open({id:uid(),name:t.name,faction:t.faction as Home,ids:t.cards.map(c=>c.cardId!)},id)
    else open(decks.find(d=>d.id===id))
  }
  get('copyDeck').onclick=()=>{
    const source=lookSource
    open({...draft,id:uid(),name:draft.name.slice(0,51)+' · копия'})
    lookSource=source
    dirty=true
  }
  home.onchange=()=>{
    const f=home.value as Home
    const keep=draft.ids.filter(id=>{const c=pool.get(id);return c&&eligible(c,f)})
    if(keep.length!==draft.ids.length&&!confirm('Убрать несовместимые карты ('+(draft.ids.length-keep.length)+')?')){
      home.value=draft.faction;return
    }
    draft.ids=keep;draft.faction=f;dirty=true;render()
  }
  name.oninput=()=>{draft.name=name.value;dirty=true;render()}
  for(const input of [search,cost,type,side])input.oninput=()=>{catalog.scrollTop=0;render()}
  get('saveDeck').onclick=()=>{
    const item={...draft,name:draft.name.trim()}
    if(decks.some(x=>x.id!==item.id&&x.name.toLowerCase()===item.name.toLowerCase())){
      message.textContent='Такое название уже есть';return
    }
    if(commit([item,...decks.filter(x=>x.id!==item.id)])){
      const source=lookSource
      open(item)
      message.textContent=item.ids.length===deckSize?'Колода сохранена':'Черновик сохранён'
      if(source&&source!==item.id){
        try{saveLook(item.id,deckLook(source))}
        catch{message.textContent+=' без украшений'}
      }
    }
  }
  get('deleteDeck').onclick=()=>{
    if(confirm('Удалить «'+draft.name+'»?')&&commit(decks.filter(x=>x.id!==draft.id)))open(decks[0])
  }
  get('exportDeck').onclick=()=>{
    if(!draft.name.trim()){message.textContent='Укажите название';return}
    const a=node('a','')
    a.download='VoidBreakers-'+draft.name+'.json'
    a.href=URL.createObjectURL(new Blob([JSON.stringify([draft],null,2)],{type:'application/json'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  const file=get<HTMLInputElement>('deckFile')
  get('importDeck').onclick=()=>file.click()
  file.onchange=async()=>{
    const input=file.files?.[0]
    file.value=''
    if(!input)return
    try{
      if(input.size>65536)throw Error()
      const items=parseDecks(await input.text())
      if(items.length!==1||!homes.includes(items[0].faction))throw Error()
      if(!discard())return
      open({...items[0],id:uid()})
      dirty=true
    }catch{message.textContent='Не удалось открыть файл колоды'}
  }
}

const pool=discoveryCatalog(loadEdits())
const presets=releaseDecks(pool)
const initial=new URLSearchParams(location.search).get('deck')
if(initial){
  document.querySelector<HTMLElement>('#shelf')!.hidden=true
  document.querySelector<HTMLElement>('#builder')!.hidden=false
  document.title=document.title.replace('Мои колоды','Конструктор колод')
  deckBuilder(pool,presets,initial)
}else shelf(pool,presets)
