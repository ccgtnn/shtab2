import type {HandMotion} from '../animation/hand.ts'
import type {Match} from './match.ts'
import {captionHeight} from '../animation/handLayout.ts'

export function previewLabel(reason:string,mana:number,cost:number){
  if(reason==='Недостаточно маны')return reason+' · '+mana+' из '+cost
  return reason||'Можно разыграть'
}

// A returning canvas may still be fading out. Only the active copy owns the caption.
export function handFocus(root:HTMLElement,motion:HandMotion,match:Match){
  function clear(){
    if(!root.hasAttribute('data-caption'))return
    delete root.dataset.caption
    root.classList.remove('ready')
  }
  function paint(){
    const id=motion.inspected
    const current=id===undefined?undefined:motion.previews.get(id)
    if(id===undefined||!current)return clear()
    const {pose,to,card}=current
    const reason=match.reason(id)
    const text=previewLabel(reason,match.hand.mana,match.hand.cost(card.card))
    if(root.dataset.caption!==text)root.dataset.caption=text
    root.classList.toggle('ready',!reason)
    root.style.setProperty('--focus-x',to.x+'px')
    root.style.setProperty('--caption-y',to.y+to.height/2+'px')
    root.style.setProperty('--caption-height',captionHeight+'px')
    root.style.setProperty('--focus-alpha',String(pose.alpha))
  }
  return {clear,paint}
}
