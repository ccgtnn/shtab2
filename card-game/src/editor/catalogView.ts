import {inGroup} from './library.ts'
import type {CardId} from '../domain/catalog.ts'
import {allIds,type Edits} from '../domain/edits.ts'
import {abilities,collection,type Filters} from '../domain/collection.ts'
import {archetypes,factionNames,paths,schools,rarities,type Faction} from '../domain/factions.ts'
import {tribes} from '../domain/abilityBuilder.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {cardList} from './list.ts'
import {collectionGrid} from './collectionGrid.ts'

type El=(id:string)=>HTMLElement
export function catalogView(root:HTMLElement,art:CardArt,el:El,choose:(id:CardId)=>void,pause:()=>void){
  const query=el('searchCard') as HTMLInputElement,group=el('groupCard') as HTMLSelectElement
  const dialog=el('catalogFilters') as HTMLDialogElement
  const entries=el('entries'),tiles=el('cardGrid')
  const list=cardList(art,entries,choose)
  const grid=collectionGrid(art,tiles,id=>{
    mode(false,false)
    choose(id)
    const active=entries.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    active?.focus({preventScroll:true})
    active?.scrollIntoView({block:'nearest',inline:'nearest'})
  })
  const controls=new Map<keyof Filters,HTMLSelectElement>()
  function field(key:keyof Filters,first:string,values:Record<string,string>){
    const select=el('filter-'+key) as HTMLSelectElement
    select.replaceChildren(new Option(first,''))
    for(const [id,label] of Object.entries(values))select.add(new Option(label,id))
    controls.set(key,select)
    return select
  }
  const faction=field('faction','Все фракции',factionNames)
  function refreshPaths(){
    const selected=controls.get('archetype')?.value
    const values=faction.value?paths(faction.value as Faction):archetypes
    const path=field('archetype','Все архетипы',values)
    if(selected&&Object.hasOwn(values,selected))path.value=selected
  }
  refreshPaths()
  field('school','Все школы',schools)
  field('rarity','Любая',rarities)
  field('mana','Любая',Object.fromEntries(Array.from({length:11},(_,i)=>[i,String(i)])))
  field('ability','Все способности',abilities)
  field('tribe','Все типы',tribes)
  field('sort','Порядок каталога',{mana:'Мана ↑',expensive:'Мана ↓',name:'Название А–Я'})
  let current:CardId,edits:Edits,cards=false,scroll=0
  function filters():Filters{
    return Object.fromEntries([...controls].map(([key,field])=>[key,field.value]))
  }
  function found(){
    const scope=group.value
    const kind=['creature','spell','weapon'].includes(scope)?scope:'all'
    return collection(edits,query.value,kind,filters()).filter(id=>inGroup(id,scope,edits))
  }
  function count(){el('applyFilters').textContent='Показать · '+found().length}
  function render(){
    const ids=found()
    const n=Object.values(filters()).filter(Boolean).length
    el('openFilters').textContent='Фильтры'+(n?' · '+n:'')
    el('openFilters').classList.toggle('active',n>0)
    el('clearCatalog').toggleAttribute('disabled',!n&&!query.value&&group.value==='all')
    el('catalogCount').textContent=ids.length+' / '+allIds(edits).filter(id=>inGroup(id,group.value,edits)).length
    if(cards){
      grid.show(ids,current,edits)
      tiles.scrollTop=scroll
    }else list(current,edits,ids)
  }
  function mode(next:boolean,refresh=true){
    if(cards===next)return
    if(cards){scroll=tiles.scrollTop;grid.clear()}
    cards=next
    if(cards)pause()
    root.classList.toggle('browsing',cards)
    el('listView').setAttribute('aria-pressed',String(!cards))
    el('gridView').setAttribute('aria-pressed',String(cards))
    if(refresh)render()
  }
  function changed(){
    scroll=0
    entries.scrollTop=entries.scrollLeft=0
    render()
  }
  function reset(){
    query.value=''
    group.value='all'
    for(const field of controls.values())field.value=''
    refreshPaths()
    scroll=0
  }
  query.oninput=group.onchange=changed
  el('gridView').onclick=()=>mode(true)
  el('listView').onclick=()=>mode(false)
  el('clearCatalog').onclick=()=>{reset();changed()}
  let previous:Filters={}
  el('openFilters').onclick=()=>{
    previous=filters()
    dialog.returnValue=''
    count()
    dialog.showModal()
  }
  dialog.onchange=e=>{if(e.target===faction)refreshPaths();count()}
  el('resetFilters').onclick=()=>{reset();dialog.close('apply')}
  el('applyFilters').onclick=()=>dialog.close('apply')
  el('cancelFilters').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    if(dialog.returnValue==='apply'){changed();return}
    faction.value=previous.faction??''
    refreshPaths()
    for(const [key,field] of controls)field.value=previous[key]??''
  }
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&cards&&!dialog.open&&!query.value){e.preventDefault();mode(false);el('gridView').focus()}
  })
  return {
    reset(){mode(false,false);reset()},
    show(id:CardId,next:Edits){current=id;edits=next;render()}
  }
}
