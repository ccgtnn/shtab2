import {definitions,custom,type CardId} from '../domain/catalog.ts'
import {baseCard,searchCards,owners,portraitFor,type Edits} from '../domain/edits.ts'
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
  let previous=''
  return (current:CardId,edits:Edits,query:string,group:string)=>{
    const used=owners(edits)
    const found=searchCards(edits,query,group)
    const buttons=found.map(id=>{
      const item=rows.get(id)??row(id)
      rows.set(id,item)
      const {button,icon,title,mana}=item
      const card=custom(id)?baseCard(id,edits):definitions[id],edit=edits[id]
      const portrait=portraitFor(id,edits,used)
      if(icon.dataset.art!==portrait){
        icon.dataset.art=portrait
        icon.src=art.thumbnail(portrait).src
      }
      button.setAttribute('aria-pressed',String(current===id))
      title.textContent=edit?.name??card.name
      title.classList.toggle('modified',!!edit)
      mana.textContent=String(edit?.cost??card.cost)
      return button
    })
    const signature=found.join('/')
    if(previous!==signature){
      entries.replaceChildren(...buttons)
      if(!buttons.length)entries.textContent='Нет подходящих карт'
      previous=signature
    }
    return found.length
  }
}
