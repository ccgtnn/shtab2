import {changed} from './library.ts'
import type {CardId} from '../domain/catalog.ts'
import {editedCard,owners,type Edits} from '../domain/edits.ts'
import type {CardArt} from '../workshop/cardArt.ts'

// Keep only nearby surfaces. A full editor canvas is 696 × 1056 px.
export function collectionGrid(art:CardArt,grid:HTMLElement,choose:(id:CardId)=>void){
  let observer:IntersectionObserver|undefined
  function clear(){
    observer?.disconnect()
    observer=undefined
    grid.replaceChildren()
  }
  function show(ids:CardId[],current:CardId,edits:Edits){
    clear()
    if(!ids.length){grid.textContent='Нет подходящих карт';return}
    const used=owners(edits)
    const buttons=ids.map(id=>{
      const button=document.createElement('button')
      button.dataset.id=id
      const card=editedCard(id,edits,used)
      button.setAttribute('aria-label',card.name+' · '+card.cost+' маны')
      button.setAttribute('aria-pressed',String(id===current))
      button.classList.toggle('modified',changed(id,edits))
      button.onclick=()=>choose(id)
      return button
    })
    grid.replaceChildren(...buttons)
    const visible=new Set<Element>()
    const watch=new IntersectionObserver(changes=>{
      if(observer!==watch)return
      for(const {target,isIntersecting} of changes){
        if(!isIntersecting){
          visible.delete(target)
          target.replaceChildren()
          continue
        }
        visible.add(target)
        const id=(target as HTMLElement).dataset.id as CardId
        const card=editedCard(id,edits,used)
        const image=art.thumbnail(card.art)
        image.decode().then(()=>{
          if(observer!==watch||!visible.has(target)||target.childElementCount)return
          const full=art.surfaceFor(card).preview()
          const thumb=document.createElement('canvas')
          thumb.width=464
          thumb.height=704
          const c=thumb.getContext('2d')!
          c.imageSmoothingQuality='high'
          c.drawImage(full,0,0,thumb.width,thumb.height)
          full.width=0
          target.replaceChildren(thumb)
        }).catch(()=>{if(observer===watch&&visible.has(target))target.textContent=card.name})
      }
    },{root:grid,rootMargin:'140px 0px'})
    observer=watch
    for(const button of buttons)watch.observe(button)
  }
  return {show,clear}
}
