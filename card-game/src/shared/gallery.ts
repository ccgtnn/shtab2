import {cardType} from '../workshop/lettering.ts'
import type {Card} from '../domain/cards.ts'
import {archetypes,factionNames,rarities} from '../domain/factions.ts'
import {cardArt} from '../workshop/cardArt.ts'
import {cardText} from '../workshop/cardText.ts'

export function gallery(root:HTMLElement,onInspect?:(card:Card,detail:HTMLDialogElement)=>void){
  const art=cardArt()
  const detail=document.createElement('dialog')
  detail.className='card-detail'
  document.body.append(detail)
  detail.onclick=e=>{if(e.target===detail)detail.close()}
  const byButton=new WeakMap<Element,Card>()
  const visible=new Set<Element>()
  async function paint(button:Element,card:Card){
    try{
      const graphics=await art
      await graphics.thumbnail(card.art).decode()
      if(!visible.has(button)||button.childElementCount)return
      const full=graphics.surfaceFor(card).preview()
      if(button===detail.querySelector('.face'))button.replaceChildren(full)
      else{
        const thumb=document.createElement('canvas')
        thumb.width=348;thumb.height=528
        const ctx=thumb.getContext('2d')!
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(full,0,0,348,528)
        full.width=0
        button.replaceChildren(thumb)
      }
    }catch{button.textContent=card.name}
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected){
        visible.delete(target);target.replaceChildren();continue
      }
      visible.add(target)
      void paint(target,byButton.get(target)!)
    }
  },{root,rootMargin:'100px 0px'})
  function inspect(c:Card){
    detail.innerHTML='<button aria-label="Закрыть">×</button><div class="face"></div><h2></h2><div class="info"></div><p></p>'
    detail.querySelector('button')!.onclick=()=>detail.close()
    detail.querySelector('h2')!.textContent=c.name
    detail.querySelector('.info')!.textContent=[factionNames[c.faction??'neutral'],archetypes[c.archetype??'shared'],rarities[c.rarity??'common']].join(' · ')
    detail.querySelector('p')!.textContent=cardText(c,true)
    const face=detail.querySelector('.face')!
    visible.add(face)
    detail.onclose=()=>{visible.delete(face);face.replaceChildren()}
    onInspect?.(c,detail)
    detail.showModal()
    detail.scrollTop=0
    void paint(face,c)
  }
  let previous:Card[]=[]
  function show(cards:Card[],action?:(card:Card)=>HTMLButtonElement){
    const same=cards.length&&cards.length===previous.length&&cards.every((c,i)=>c===previous[i])
    if(!same){
      observer.disconnect()
      visible.clear()
      root.replaceChildren()
      previous=cards
      if(!cards.length){root.textContent='Нет подходящих карт';return}
    }
    cards.forEach((card,i)=>{
      const tile=same?root.children[i]:document.createElement('article')
      if(!same){
        const button=document.createElement('button')
        button.className='face'
        button.setAttribute('aria-label','Открыть '+card.name)
        button.setAttribute('aria-description',cardType(card))
        button.onclick=()=>inspect(card)
        byButton.set(button,card)
        tile.append(button);root.append(tile);observer.observe(button)
      }
      if(action){
        const next=action(card)
        const old=tile.children[1]
        if(old){
          const focus=old===document.activeElement
          old.replaceWith(next)
          if(focus&&!next.disabled)next.focus({preventScroll:true})
        }else tile.append(next)
      }
    })
  }
  return {show}
}
