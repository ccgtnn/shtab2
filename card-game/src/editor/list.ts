import {artPath} from '../domain/gallery.ts'
import {changed} from './library.ts'
import {definitions,custom,type CardId} from '../domain/catalog.ts'
import {baseCard,owners,portraitFor,type Edits} from '../domain/edits.ts'
import type {CardArt} from '../workshop/cardArt.ts'

// Keep portrait nodes and scroll position while typing or changing stats.
export function cardList(art:CardArt,entries:HTMLElement,select:(id:CardId)=>void){
  function row(id:CardId){
    const button=document.createElement('button')
    button.dataset.id=id
    const icon=new Image()
    icon.alt=''
    const title=document.createElement('span')
    const mana=document.createElement('b')
    button.append(icon,title,mana)
    button.onclick=()=>select(id)
    return {button,icon,title,mana}
  }
  const rows=new Map<CardId,ReturnType<typeof row>>()
  let previous:string|undefined
  return (current:CardId,edits:Edits,found:CardId[])=>{
    const used=owners(edits)
    const buttons=found.map(id=>{
      const item=rows.get(id)??row(id)
      rows.set(id,item)
      const {button,icon,title,mana}=item
      const card=custom(id)?baseCard(id,edits):definitions[id],edit=edits[id]
      const portrait=portraitFor(id,edits,used)
      if(icon.dataset.art!==portrait){
        icon.dataset.art=portrait
        icon.src=portrait.startsWith('vb2-')?import.meta.env.BASE_URL+'art/'+artPath(portrait,'tokens'):art.thumbnail(portrait).src
      }
      button.setAttribute('aria-pressed',String(current===id))
      title.textContent=edit?.name??card.name
      title.classList.toggle('modified',changed(id,edits))
      mana.textContent=String(edit?.cost??card.cost)
      return button
    })
    const signature=found.join('/')
    if(previous!==signature){
      entries.replaceChildren(...buttons)
      if(!buttons.length)entries.textContent='Нет подходящих карт'
      previous=signature
    }
  }
}
