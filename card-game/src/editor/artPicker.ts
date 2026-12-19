import type {CardArt} from '../workshop/cardArt.ts'
import {illustrations,suggestions,artPath,releaseArt} from '../domain/gallery.ts'
import {legacyHomes} from '../domain/legacyIdentity.ts'
import {factionNames} from '../domain/factions.ts'
import type {CardId} from '../domain/catalog.ts'
import {editedCard,owners,type Edits} from '../domain/edits.ts'

type Item=typeof illustrations[number]
const typeName={spell:'Заклинание',minion:'Существо',weapon:'Оружие'}
const home=(key:Item[1])=>key==='neutral'?'neutral':legacyHomes[key]
const groupName=(key:Item[1])=>factionNames[home(key)]
const pageSize=12

export function artPicker(art:CardArt,el:(id:string)=>HTMLElement,choose:(art?:string)=>void){
  const dialog=el('gallery') as HTMLDialogElement
  const input=(id:string)=>el(id) as HTMLInputElement
  const search=input('artSearch'),group=input('artGroup'),type=input('artKind'),status=input('artStatus')
  const grid=el('galleryGrid')
  for(const key of new Set(illustrations.map(i=>home(i[1]))))group.append(new Option(factionNames[key],key))
  let page=0,edits:Edits={},current:CardId='eyra',selected:Item|undefined
  let used=owners(edits)
  const title=(id:string)=>illustrations.find(i=>i[0]===id)?.[3]??id
  function ownerName(id:string){
    const owner=used.get(id)
    return owner?editedCard(owner,edits,used).name+' · '+owner:''
  }
  function inspect(item?:Item){
    selected=item
    const assign=el('assignArt') as HTMLButtonElement
    const owner=item&&used.get(item[0])
    assign.disabled=!item||!!owner
    assign.textContent=owner===current?'Уже выбрано':owner?'Занято':'Назначить'
    el('artLarge').replaceChildren()
    el('artTitle').textContent=item?.[3]??'Нет совпадений'
    el('artMeta').textContent=item?[groupName(item[1]),typeName[item[2]],item[0]].join(' · '):'Измени запрос или фильтры'
    el('artOwner').textContent=item&&owner?'Владелец · '+ownerName(item[0]):
      item&&suggestions[current]===item[0]?'Рекомендуется для этой карты':''
    if(item){
      const img=new Image()
      img.src=import.meta.env.BASE_URL+'art/'+artPath(item[0],'large')
      el('artLarge').append(img)
    }
    for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(item?.[0]===b.dataset.art))
  }
  function draw(){
    const query=search.value.toLowerCase().trim()
    const matches=illustrations.filter(([id,job,kind,name])=>
      (!group.value||home(job)===group.value)&&(!type.value||kind===type.value)&&
      (status.value==='all'||used.has(id)===(status.value==='used'))&&
      (!query||[id,name,groupName(job),ownerName(id)].some(v=>v.toLowerCase().includes(query))))
    const suggested=matches.findIndex(([id])=>id===suggestions[current])
    if(suggested>0)matches.unshift(...matches.splice(suggested,1))
    const count=Math.max(1,Math.ceil(matches.length/pageSize))
    page=Math.max(0,Math.min(count-1,page))
    const items=matches.slice(page*pageSize,(page+1)*pageSize)
    grid.replaceChildren(...items.map(([id,,,name],index)=>{
      const b=document.createElement('button')
      b.dataset.art=id
      b.classList.toggle('taken',used.has(id))
      b.classList.toggle('recommended',!used.has(id)&&suggestions[current]===id)
      const caption=document.createElement('span')
      caption.textContent=name
      b.append(art.thumbnail(id).cloneNode(),caption)
      b.onclick=()=>inspect(items[index])
      return b
    }))
    grid.scrollTop=0
    el('artPages').textContent=(page+1)+' / '+count+'　·　'+matches.length+' работ'
    el('prevArt').toggleAttribute('disabled',page===0)
    el('nextArt').toggleAttribute('disabled',page+1>=count)
    inspect(items[0])
  }
  for(const field of [search,group,type,status])field.oninput=()=>{page=0;draw()}
  el('prevArt').onclick=()=>{page--;draw()}
  el('nextArt').onclick=()=>{page++;draw()}
  el('closeArt').onclick=()=>dialog.close()
  el('assignArt').onclick=()=>{
    if(selected&&!used.has(selected[0])){choose(selected[0]);dialog.close()}
  }
  el('freeArt').onclick=()=>choose()
  el('openArt').onclick=()=>{
    search.value=group.value=type.value=''
    status.value='free'
    page=0
    draw()
    dialog.showModal()
    el('closeArt').focus()
  }
  return (changes:Edits,id:CardId)=>{
    current=id
    edits=changes
    used=owners(edits)
    const assigned=edits[id]?.art
    el('artCount').textContent='Всего '+illustrations.length+' · Свободно '+(illustrations.length-used.size)+' · Занято '+used.size
    el('currentArt').textContent=assigned?title(assigned):releaseArt(id)?title(editedCard(id,edits,used).art):'По умолчанию'
    el('freeArt').hidden=!assigned
  }
}
